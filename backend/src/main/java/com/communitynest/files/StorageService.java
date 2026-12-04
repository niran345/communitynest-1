package com.communitynest.files;

import com.communitynest.common.ApiException;
import com.communitynest.config.AppProperties;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Duration;
import java.util.Set;
import java.util.UUID;

/**
 * Stores photos and documents in Amazon S3 when S3_BUCKET is set, otherwise on local disk.
 * S3 files are private; the API hands out short-lived pre-signed links.
 */
@Service
public class StorageService {

    private static final Set<String> ALLOWED = Set.of(
            "image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf",
            "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "text/plain", "text/csv");

    private final String bucket;
    private final Path localDir;
    private S3Client s3;
    private S3Presigner presigner;

    public StorageService(AppProperties props) throws IOException {
        this.bucket = props.aws().s3Bucket();
        this.localDir = Path.of(props.storage().localDir()).toAbsolutePath();
        if (useS3()) {
            Region region = Region.of(props.aws().region());
            this.s3 = S3Client.builder().region(region).build();
            this.presigner = S3Presigner.builder().region(region).build();
        } else {
            Files.createDirectories(localDir);
        }
    }

    public boolean useS3() {
        return bucket != null && !bucket.isBlank();
    }

    /** Saves the upload and returns its storage key. */
    public String save(Long communityId, String folder, MultipartFile file) throws IOException {
        String type = file.getContentType() == null ? "" : file.getContentType();
        if (!ALLOWED.contains(type)) throw ApiException.badRequest("File type not allowed: " + type);
        String original = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String safe = original.replaceAll("[^A-Za-z0-9._-]", "_");
        String key = "c" + communityId + "/" + folder + "/" + UUID.randomUUID() + "-" + safe;
        try (InputStream in = file.getInputStream()) {
            if (useS3()) {
                s3.putObject(b -> b.bucket(bucket).key(key).contentType(type)
                        .serverSideEncryption("AES256"), RequestBody.fromInputStream(in, file.getSize()));
            } else {
                Path target = localDir.resolve(key).normalize();
                if (!target.startsWith(localDir)) throw ApiException.badRequest("Bad file name");
                Files.createDirectories(target.getParent());
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
        }
        return key;
    }

    /** A link the client can open; pre-signed for S3 (15 minutes), API path for local storage. */
    public String url(String key) {
        if (key == null) return null;
        if (useS3()) {
            return presigner.presignGetObject(b -> b.signatureDuration(Duration.ofMinutes(15))
                    .getObjectRequest(g -> g.bucket(bucket).key(key))).url().toString();
        }
        return "/api/files/" + key;
    }

    public Path local(String key) {
        Path p = localDir.resolve(key).normalize();
        if (!p.startsWith(localDir)) throw ApiException.badRequest("Bad path");
        return p;
    }

    public void delete(String key) {
        if (key == null) return;
        try {
            if (useS3()) s3.deleteObject(b -> b.bucket(bucket).key(key));
            else Files.deleteIfExists(local(key));
        } catch (Exception ignored) {
            // best effort
        }
    }
}
