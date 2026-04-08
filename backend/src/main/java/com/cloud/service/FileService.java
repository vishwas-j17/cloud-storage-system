package com.cloud.service;

import com.cloud.dto.FileResponse;
import com.cloud.model.FileMetadata;
import com.cloud.repository.FileRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.*;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class FileService {

    private final FileRepository fileRepository;
    private final Path storagePath;

    public FileService(FileRepository fileRepository,
                       @Value("${app.storage.path}") String storagePath) {
        this.fileRepository = fileRepository;
        this.storagePath = Paths.get(storagePath).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.storagePath);
        } catch (IOException e) {
            throw new RuntimeException("Could not create storage directory", e);
        }
    }

    public FileResponse uploadFile(MultipartFile file, Long userId) throws IOException {
        // Create user directory
        Path userDir = storagePath.resolve("user_" + userId);
        Files.createDirectories(userDir);

        // Clean filename and handle duplicates
        String originalFilename = StringUtils.cleanPath(file.getOriginalFilename());
        String filename = resolveFilename(userDir, originalFilename);

        // Save file
        Path targetPath = userDir.resolve(filename);
        Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

        // Save metadata
        FileMetadata metadata = new FileMetadata(
                filename,
                targetPath.toString(),
                file.getSize(),
                file.getContentType(),
                userId
        );
        metadata = fileRepository.save(metadata);

        return toResponse(metadata);
    }

    public List<FileResponse> listFiles(Long userId) {
        return fileRepository.findByUserIdOrderByUploadDateDesc(userId)
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public Resource downloadFile(Long fileId, Long userId) throws MalformedURLException {
        FileMetadata metadata = fileRepository.findById(fileId)
                .orElseThrow(() -> new RuntimeException("File not found"));

        if (!metadata.getUserId().equals(userId)) {
            throw new RuntimeException("Access denied");
        }

        Path filePath = Paths.get(metadata.getFilepath());
        Resource resource = new UrlResource(filePath.toUri());

        if (!resource.exists()) {
            throw new RuntimeException("File not found on disk");
        }

        return resource;
    }

    public FileMetadata getFileMetadata(Long fileId, Long userId) {
        FileMetadata metadata = fileRepository.findById(fileId)
                .orElseThrow(() -> new RuntimeException("File not found"));

        if (!metadata.getUserId().equals(userId)) {
            throw new RuntimeException("Access denied");
        }

        return metadata;
    }

    public void deleteFile(Long fileId, Long userId) throws IOException {
        FileMetadata metadata = fileRepository.findById(fileId)
                .orElseThrow(() -> new RuntimeException("File not found"));

        if (!metadata.getUserId().equals(userId)) {
            throw new RuntimeException("Access denied");
        }

        // Delete physical file
        Path filePath = Paths.get(metadata.getFilepath());
        Files.deleteIfExists(filePath);

        // Delete metadata
        fileRepository.delete(metadata);
    }

    public Map<String, Object> getStorageUsage(Long userId) {
        List<FileMetadata> files = fileRepository.findByUserId(userId);
        long totalSize = files.stream().mapToLong(FileMetadata::getSize).sum();
        int fileCount = files.size();

        Map<String, Object> usage = new HashMap<>();
        usage.put("totalSize", totalSize);
        usage.put("fileCount", fileCount);
        usage.put("formattedSize", formatFileSize(totalSize));
        return usage;
    }

    private String resolveFilename(Path directory, String filename) {
        Path target = directory.resolve(filename);
        if (!Files.exists(target)) {
            return filename;
        }

        String name = filename;
        String extension = "";
        int dotIndex = filename.lastIndexOf('.');
        if (dotIndex > 0) {
            name = filename.substring(0, dotIndex);
            extension = filename.substring(dotIndex);
        }

        int counter = 1;
        while (Files.exists(directory.resolve(name + "_" + counter + extension))) {
            counter++;
        }
        return name + "_" + counter + extension;
    }

    private String formatFileSize(long bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return String.format("%.1f KB", bytes / 1024.0);
        if (bytes < 1024L * 1024 * 1024) return String.format("%.1f MB", bytes / (1024.0 * 1024));
        return String.format("%.1f GB", bytes / (1024.0 * 1024 * 1024));
    }

    private FileResponse toResponse(FileMetadata metadata) {
        return new FileResponse(
                metadata.getId(),
                metadata.getFilename(),
                metadata.getSize(),
                metadata.getContentType(),
                metadata.getUploadDate()
        );
    }
}
