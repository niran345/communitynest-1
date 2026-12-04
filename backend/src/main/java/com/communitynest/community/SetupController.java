package com.communitynest.community;

import com.communitynest.auth.JwtService;
import com.communitynest.auth.Role;
import com.communitynest.auth.User;
import com.communitynest.auth.UserRepository;
import com.communitynest.chat.ChatChannel;
import com.communitynest.chat.ChatChannelRepository;
import com.communitynest.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.util.Map;

/**
 * First-run wizard: on a brand-new install (no communities yet) the app shows a
 * "Create your community" screen instead of the sign-in page. Disabled once a community exists.
 */
@RestController
@RequestMapping("/api/setup")
public class SetupController {

    public record FirstRun(@NotBlank String communityName, Community.Type type, String city,
                           @Size(max = 2) String state, @NotBlank String firstName, @NotBlank String lastName,
                           @NotBlank @Email String email, @NotBlank @Size(min = 8) String password) {}

    private final CommunityRepo communities;
    private final UserRepository users;
    private final ChatChannelRepository channels;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    public SetupController(CommunityRepo communities, UserRepository users, ChatChannelRepository channels,
                           PasswordEncoder encoder, JwtService jwt) {
        this.communities = communities;
        this.users = users;
        this.channels = channels;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @GetMapping("/status")
    public Map<String, Object> status() {
        return Map.of("needsSetup", communities.count() == 0, "version", "1.0.0");
    }

    @PostMapping
    @Transactional
    public Map<String, Object> setup(@Valid @RequestBody FirstRun req) {
        if (communities.count() > 0) throw ApiException.forbidden();
        Community c = new Community();
        c.setName(req.communityName());
        c.setType(req.type() == null ? Community.Type.HOA : req.type());
        c.setCity(req.city());
        c.setState(req.state() == null ? null : req.state().toUpperCase());
        c.setInviteCode(code());
        communities.save(c);
        User admin = new User();
        admin.setCommunityId(c.getId());
        admin.setEmail(req.email().toLowerCase());
        admin.setFirstName(req.firstName());
        admin.setLastName(req.lastName());
        admin.setRole(Role.ADMIN);
        admin.setPasswordHash(encoder.encode(req.password()));
        users.save(admin);
        for (String[] ch : new String[][]{{"General", "COMMUNITY"}, {"Board", "BOARD"}, {"Staff", "STAFF"}}) {
            ChatChannel cc = new ChatChannel();
            cc.setCommunityId(c.getId());
            cc.setName(ch[0]);
            cc.setType(ch[1]);
            channels.save(cc);
        }
        return Map.of("accessToken", jwt.accessToken(admin), "refreshToken", jwt.refreshToken(admin),
                "user", admin, "community", c);
    }

    private static String code() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        SecureRandom r = new SecureRandom();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 8; i++) sb.append(chars.charAt(r.nextInt(chars.length())));
        return sb.toString();
    }
}
