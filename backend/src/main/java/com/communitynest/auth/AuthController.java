package com.communitynest.auth;

import com.communitynest.common.ApiException;
import com.communitynest.community.Community;
import com.communitynest.community.CommunityRepo;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    public record RegisterRequest(@NotBlank String inviteCode, @NotBlank @Email String email,
                                  @NotBlank @Size(min = 8, max = 100) String password,
                                  @NotBlank String firstName, @NotBlank String lastName,
                                  String phone, Long unitId, String residentType) {}

    public record RefreshRequest(@NotBlank String refreshToken) {}

    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank @Size(min = 8) String newPassword) {}

    public record ProfileUpdate(String firstName, String lastName, String phone, String avatarUrl,
                                Boolean directoryOptIn, Boolean notifyEmail, Boolean notifySms,
                                Boolean notifyPush, String pushToken, String pushPlatform) {}

    public record TokenResponse(String accessToken, String refreshToken, User user, Community community) {}

    private final UserRepository users;
    private final CommunityRepo communities;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    /** Simple in-memory brute-force guard: max 10 failed logins per email per 15 minutes. */
    private final Map<String, long[]> failures = new ConcurrentHashMap<>();

    public AuthController(UserRepository users, CommunityRepo communities, PasswordEncoder encoder, JwtService jwt) {
        this.users = users;
        this.communities = communities;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @PostMapping("/login")
    @Transactional
    public TokenResponse login(@Valid @RequestBody LoginRequest req) {
        String key = req.email().toLowerCase();
        long[] f = failures.get(key);
        long now = System.currentTimeMillis();
        if (f != null && f[0] >= 10 && now - f[1] < 15 * 60_000) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many attempts. Try again in 15 minutes.");
        }
        User u = users.findByEmailIgnoreCase(req.email())
                .filter(User::isActive)
                .filter(x -> encoder.matches(req.password(), x.getPasswordHash()))
                .orElse(null);
        if (u == null) {
            failures.merge(key, new long[]{1, now}, (a, b) -> new long[]{now - a[1] > 15 * 60_000 ? 1 : a[0] + 1, now});
            throw new BadCredentialsException("bad");
        }
        failures.remove(key);
        u.setLastLoginAt(Instant.now());
        return tokens(u);
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TokenResponse register(@Valid @RequestBody RegisterRequest req) {
        Community c = communities.findByInviteCodeIgnoreCase(req.inviteCode())
                .orElseThrow(() -> ApiException.badRequest("Invite code not recognised"));
        if (users.existsByEmailIgnoreCase(req.email())) {
            throw ApiException.conflict("An account with this email already exists");
        }
        User u = new User();
        u.setCommunityId(c.getId());
        u.setEmail(req.email().trim().toLowerCase());
        u.setPasswordHash(encoder.encode(req.password()));
        u.setFirstName(req.firstName().trim());
        u.setLastName(req.lastName().trim());
        u.setPhone(req.phone());
        u.setUnitId(req.unitId());
        u.setResidentType(req.residentType() == null ? "OWNER" : req.residentType());
        u.setRole(Role.RESIDENT);
        users.save(u);
        return tokens(u);
    }

    @PostMapping("/refresh")
    @Transactional(readOnly = true)
    public TokenResponse refresh(@Valid @RequestBody RefreshRequest req) {
        AuthPrincipal p = jwt.parse(req.refreshToken(), "refresh");
        if (p == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "Session expired. Please sign in again.");
        User u = users.findById(p.userId()).filter(User::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Account disabled"));
        return tokens(u);
    }

    @GetMapping("/me")
    @Transactional(readOnly = true)
    public Map<String, Object> me() {
        User u = users.findById(CurrentUser.id()).orElseThrow(() -> ApiException.notFound("User"));
        Community c = communities.findById(u.getCommunityId()).orElse(null);
        return Map.of("user", u, "community", c == null ? Map.of() : c);
    }

    @PutMapping("/me")
    @Transactional
    public User updateProfile(@RequestBody ProfileUpdate p) {
        User u = users.findById(CurrentUser.id()).orElseThrow(() -> ApiException.notFound("User"));
        if (p.firstName() != null) u.setFirstName(p.firstName());
        if (p.lastName() != null) u.setLastName(p.lastName());
        if (p.phone() != null) u.setPhone(p.phone());
        if (p.avatarUrl() != null) u.setAvatarUrl(p.avatarUrl());
        if (p.directoryOptIn() != null) u.setDirectoryOptIn(p.directoryOptIn());
        if (p.notifyEmail() != null) u.setNotifyEmail(p.notifyEmail());
        if (p.notifySms() != null) u.setNotifySms(p.notifySms());
        if (p.notifyPush() != null) u.setNotifyPush(p.notifyPush());
        if (p.pushToken() != null && !p.pushToken().equals(u.getPushToken())) {
            u.setPushToken(p.pushToken());
            u.setPushPlatform(p.pushPlatform() == null ? "ANDROID" : p.pushPlatform().toUpperCase());
            u.setPushEndpointArn(null);
        }
        return u;
    }

    @PostMapping("/change-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        User u = users.findById(CurrentUser.id()).orElseThrow(() -> ApiException.notFound("User"));
        if (!encoder.matches(req.currentPassword(), u.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        u.setPasswordHash(encoder.encode(req.newPassword()));
    }

    private TokenResponse tokens(User u) {
        Community c = communities.findById(u.getCommunityId()).orElse(null);
        return new TokenResponse(jwt.accessToken(u), jwt.refreshToken(u), u, c);
    }
}
