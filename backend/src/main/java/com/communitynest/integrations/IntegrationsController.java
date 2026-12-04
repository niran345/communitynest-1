package com.communitynest.integrations;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.community.Community;
import com.communitynest.community.CommunityRepo;
import com.communitynest.leasing.LeaseRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Map;

/**
 * Integration endpoints:
 *  - audit log (admins)
 *  - integration key used by outside systems calling back into CommunityNest
 *  - e-signature callback (DocuSign Connect / Dropbox Sign / PandaDoc via Zapier or your own relay)
 *  - test webhook delivery
 */
@RestController
@RequestMapping("/api/integrations")
public class IntegrationsController {

    public record EsignCallback(String envelopeId, Long leaseId, String status, String signedDocumentKey) {}

    private final AuditLogRepository audit;
    private final CommunityRepo communities;
    private final LeaseRepository leases;
    private final WebhookService webhooks;

    public IntegrationsController(AuditLogRepository audit, CommunityRepo communities, LeaseRepository leases,
                                  WebhookService webhooks) {
        this.audit = audit;
        this.communities = communities;
        this.leases = leases;
        this.webhooks = webhooks;
    }

    @GetMapping("/audit-log")
    public Page<AuditLog> auditLog(@RequestParam(defaultValue = "0") int page) {
        CurrentUser.requireAdmin();
        return audit.findByCommunityId(CurrentUser.communityId(), PageRequest.of(page, 100, Sort.by(Sort.Direction.DESC, "id")));
    }

    /** Creates (or rotates) the key outside systems send in the X-CommunityNest-Key header. Shown once. */
    @PostMapping("/key")
    @Transactional
    public Map<String, String> rotateKey() {
        CurrentUser.requireAdmin();
        Community c = communities.findById(CurrentUser.communityId()).orElseThrow();
        byte[] b = new byte[24];
        new SecureRandom().nextBytes(b);
        String key = "cn_" + HexFormat.of().formatHex(b);
        c.setIntegrationKey(key);
        return Map.of("key", key, "communityId", String.valueOf(c.getId()));
    }

    @PostMapping("/webhooks/test")
    public Map<String, String> testWebhook() {
        CurrentUser.requireAdmin();
        webhooks.publish(CurrentUser.communityId(), "test.ping", Map.of("message", "Hello from CommunityNest"));
        return Map.of("status", "sent");
    }

    /** Called by your e-signature tool when a lease envelope is completed or declined. */
    @PostMapping("/esign/callback")
    @Transactional
    public Map<String, String> esignCallback(@RequestParam Long communityId,
                                             @RequestHeader("X-CommunityNest-Key") String key,
                                             @RequestBody EsignCallback body) {
        Community c = communities.findById(communityId).orElseThrow(() -> ApiException.notFound("Community"));
        if (c.getIntegrationKey() == null || !MessageDigest.isEqual(c.getIntegrationKey().getBytes(), key.getBytes())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Bad integration key");
        }
        var lease = body.leaseId() != null
                ? leases.findByIdAndCommunityId(body.leaseId(), communityId)
                : leases.findAllByCommunityId(communityId).stream()
                .filter(l -> body.envelopeId() != null && body.envelopeId().equals(l.getSignatureEnvelopeId())).findFirst();
        var l = lease.orElseThrow(() -> ApiException.notFound("Lease"));
        String status = body.status() == null ? "" : body.status().toUpperCase();
        if (status.contains("COMPLET") || status.contains("SIGNED")) {
            l.setSignatureStatus("SIGNED");
            if ("DRAFT".equals(l.getStatus())) l.setStatus("ACTIVE");
        } else if (status.contains("DECLIN") || status.contains("VOID")) {
            l.setSignatureStatus("DECLINED");
        }
        if (body.envelopeId() != null) l.setSignatureEnvelopeId(body.envelopeId());
        if (body.signedDocumentKey() != null) l.setDocumentKey(body.signedDocumentKey());
        return Map.of("ok", "true", "signatureStatus", l.getSignatureStatus());
    }
}
