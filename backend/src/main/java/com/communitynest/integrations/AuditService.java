package com.communitynest.integrations;

import com.communitynest.auth.AuthPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Audit trail: every successful create / update / delete through the API is recorded with who, what,
 * when and from which IP. Admins see it under Settings → Audit log.
 */
@Aspect
@Component
public class AuditService {

    private final AuditLogRepository logs;

    public AuditService(AuditLogRepository logs) {
        this.logs = logs;
    }

    @AfterReturning("within(com.communitynest..*) && ("
            + "@annotation(org.springframework.web.bind.annotation.PostMapping) || "
            + "@annotation(org.springframework.web.bind.annotation.PutMapping) || "
            + "@annotation(org.springframework.web.bind.annotation.DeleteMapping))")
    public void afterWrite() {
        HttpServletRequest req = request();
        if (req == null) return;
        String uri = req.getRequestURI();
        if (uri.startsWith("/api/auth") || uri.contains("/webhook")) return;
        String action = switch (req.getMethod()) {
            case "POST" -> "CREATE";
            case "PUT", "PATCH" -> "UPDATE";
            case "DELETE" -> "DELETE";
            default -> req.getMethod();
        };
        record(action, uri.replaceFirst("^/api/", ""), null);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String action, String resource, String resourceId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AuthPrincipal p)) return;
        AuditLog l = new AuditLog();
        l.setCommunityId(p.communityId());
        l.setUserId(p.userId());
        l.setUserEmail(p.email());
        l.setAction(action);
        l.setResource(resource.length() > 120 ? resource.substring(0, 120) : resource);
        l.setResourceId(resourceId);
        HttpServletRequest req = request();
        if (req != null) {
            String fwd = req.getHeader("X-Forwarded-For");
            l.setIp(fwd != null ? fwd.split(",")[0].trim() : req.getRemoteAddr());
        }
        logs.save(l);
    }

    private static HttpServletRequest request() {
        return RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes a ? a.getRequest() : null;
    }
}
