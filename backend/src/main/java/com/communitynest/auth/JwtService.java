package com.communitynest.auth;

import com.communitynest.config.AppProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {

    private final SecretKey key;
    private final Duration accessTtl;
    private final Duration refreshTtl;

    public JwtService(AppProperties props) {
        byte[] secret = props.jwt().secret().getBytes(StandardCharsets.UTF_8);
        if (secret.length < 64) {
            throw new IllegalStateException("JWT_SECRET must be at least 64 characters long");
        }
        this.key = Keys.hmacShaKeyFor(secret);
        this.accessTtl = Duration.ofMinutes(props.jwt().accessTtlMinutes());
        this.refreshTtl = Duration.ofDays(props.jwt().refreshTtlDays());
    }

    public String accessToken(User u) {
        return build(u, "access", accessTtl);
    }

    public String refreshToken(User u) {
        return build(u, "refresh", refreshTtl);
    }

    private String build(User u, String type, Duration ttl) {
        Instant now = Instant.now();
        var builder = Jwts.builder()
                .subject(String.valueOf(u.getId()))
                .claim("typ", type)
                .claim("cid", u.getCommunityId())
                .claim("role", u.getRole().name())
                .claim("email", u.getEmail())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(ttl)));
        if (u.getUnitId() != null) {
            builder.claim("unit", u.getUnitId());
        }
        return builder.signWith(key).compact();
    }

    /** Returns the principal for a valid token of the expected type, or null. */
    public AuthPrincipal parse(String token, String expectedType) {
        try {
            Claims c = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
            if (!expectedType.equals(c.get("typ", String.class))) return null;
            Number unit = c.get("unit", Number.class);
            return new AuthPrincipal(
                    Long.valueOf(c.getSubject()),
                    c.get("cid", Number.class).longValue(),
                    Role.valueOf(c.get("role", String.class)),
                    c.get("email", String.class),
                    unit == null ? null : unit.longValue());
        } catch (Exception e) {
            return null;
        }
    }
}
