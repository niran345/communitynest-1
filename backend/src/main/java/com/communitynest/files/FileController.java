package com.communitynest.files;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

@RestController
@RequestMapping("/api/files")
public class FileController {

    private final StorageService storage;

    public FileController(StorageService storage) {
        this.storage = storage;
    }

    /** Upload a photo or document; returns a key to store on the record and a link to show it. */
    @PostMapping(consumes = "multipart/form-data")
    public Map<String, String> upload(@RequestParam("file") MultipartFile file,
                                      @RequestParam(defaultValue = "uploads") String folder) throws IOException {
        if (!folder.matches("[a-z-]{1,30}")) throw ApiException.badRequest("Bad folder");
        String key = storage.save(CurrentUser.communityId(), folder, file);
        return Map.of("key", key, "url", storage.url(key));
    }

    /** Signed link for a stored key (S3) — the key must belong to the caller's community. */
    @GetMapping("/link")
    public Map<String, String> link(@RequestParam String key) {
        requireOwnCommunity(key);
        return Map.of("url", storage.url(key));
    }

    /** Serves locally stored files (development / single-server installs). */
    @GetMapping("/c{cid}/**")
    public ResponseEntity<Resource> serve(@PathVariable Long cid,
                                          jakarta.servlet.http.HttpServletRequest req) {
        String key = req.getRequestURI().substring("/api/files/".length());
        requireOwnCommunity(key);
        Path p = storage.local(key);
        if (!Files.exists(p)) throw ApiException.notFound("File");
        return ResponseEntity.ok()
                .contentType(MediaTypeFactory.getMediaType(p.getFileName().toString())
                        .orElse(org.springframework.http.MediaType.APPLICATION_OCTET_STREAM))
                .body(new FileSystemResource(p));
    }

    private void requireOwnCommunity(String key) {
        if (!key.startsWith("c" + CurrentUser.communityId() + "/")) throw ApiException.forbidden();
    }
}
