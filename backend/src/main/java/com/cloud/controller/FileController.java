package com.cloud.controller;

import com.cloud.dto.FileResponse;
import com.cloud.model.FileMetadata;
import com.cloud.model.User;
import com.cloud.repository.UserRepository;
import com.cloud.service.FileService;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/files")
public class FileController {

    private final FileService fileService;
    private final UserRepository userRepository;

    public FileController(FileService fileService, UserRepository userRepository) {
        this.fileService = fileService;
        this.userRepository = userRepository;
    }

    @PostMapping("/upload")
    public ResponseEntity<?> uploadFile(@RequestParam("file") MultipartFile file,
                                         Authentication authentication) {
        try {
            Long userId = getUserId(authentication);
            FileResponse response = fileService.uploadFile(file, userId);
            return ResponseEntity.ok(response);
        } catch (IOException e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to upload file: " + e.getMessage()));
        }
    }

    @GetMapping
    public ResponseEntity<List<FileResponse>> listFiles(Authentication authentication) {
        Long userId = getUserId(authentication);
        List<FileResponse> files = fileService.listFiles(userId);
        return ResponseEntity.ok(files);
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> downloadFile(@PathVariable Long id,
                                           Authentication authentication) {
        try {
            Long userId = getUserId(authentication);
            FileMetadata metadata = fileService.getFileMetadata(id, userId);
            Resource resource = fileService.downloadFile(id, userId);

            String contentType = metadata.getContentType();
            if (contentType == null) {
                contentType = "application/octet-stream";
            }

            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .header(HttpHeaders.CONTENT_DISPOSITION,
                            "attachment; filename=\"" + metadata.getFilename() + "\"")
                    .body(resource);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to download file"));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteFile(@PathVariable Long id,
                                         Authentication authentication) {
        try {
            Long userId = getUserId(authentication);
            fileService.deleteFile(id, userId);
            return ResponseEntity.ok(Map.of("message", "File deleted successfully"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to delete file"));
        }
    }

    @GetMapping("/usage")
    public ResponseEntity<Map<String, Object>> getStorageUsage(Authentication authentication) {
        Long userId = getUserId(authentication);
        Map<String, Object> usage = fileService.getStorageUsage(userId);
        return ResponseEntity.ok(usage);
    }

    private Long getUserId(Authentication authentication) {
        String username = authentication.getName();
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return user.getId();
    }
}
