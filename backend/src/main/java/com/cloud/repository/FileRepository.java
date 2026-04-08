package com.cloud.repository;

import com.cloud.model.FileMetadata;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FileRepository extends JpaRepository<FileMetadata, Long> {
    List<FileMetadata> findByUserId(Long userId);
    List<FileMetadata> findByUserIdOrderByUploadDateDesc(Long userId);
}
