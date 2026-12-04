package com.communitynest.community;

import com.communitynest.auth.CurrentUser;
import com.communitynest.auth.Role;
import com.communitynest.auth.User;
import com.communitynest.auth.UserRepository;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.security.SecureRandom;
import java.util.List;

@RestController
public class CommunityController {

    public record NewCommunity(@NotBlank String name, Community.Type type, String city, String state,
                               @NotBlank @Email String adminEmail, @NotBlank String adminFirstName,
                               @NotBlank String adminLastName, @NotBlank String adminPassword) {}

    public record InviteUser(@NotBlank @Email String email, @NotBlank String firstName, @NotBlank String lastName,
                             String phone, Role role, Long unitId, String residentType, @NotBlank String tempPassword) {}

    public record UserAdminUpdate(Role role, Long unitId, String residentType, Boolean active, String phone) {}

    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private final SecureRandom random = new SecureRandom();

    private final CommunityRepo communities;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public CommunityController(CommunityRepo communities, UserRepository users, PasswordEncoder encoder) {
        this.communities = communities;
        this.users = users;
        this.encoder = encoder;
    }

    // ---------- community settings ----------

    @GetMapping("/api/community")
    public Community current() {
        return communities.findById(CurrentUser.communityId()).orElseThrow(() -> ApiException.notFound("Community"));
    }

    @PutMapping("/api/community")
    @Transactional
    public Community updateSettings(@RequestBody Community body) {
        CurrentUser.requireAdmin();
        Community c = current();
        c.setName(body.getName());
        c.setType(body.getType());
        c.setAddressLine(body.getAddressLine());
        c.setCity(body.getCity());
        c.setState(body.getState());
        c.setZip(body.getZip());
        c.setTimezone(body.getTimezone());
        c.setLogoUrl(body.getLogoUrl());
        c.setPrimaryColor(body.getPrimaryColor());
        c.setContactEmail(body.getContactEmail());
        c.setContactPhone(body.getContactPhone());
        c.setDefaultDuesCents(body.getDefaultDuesCents());
        c.setDuesDayOfMonth(Math.max(1, Math.min(28, body.getDuesDayOfMonth())));
        c.setEnabledModules(body.getEnabledModules());
        c.setMaxVehiclesPerUnit(body.getMaxVehiclesPerUnit());
        c.setVisitorParkingMaxHours(body.getVisitorParkingMaxHours());
        c.setVisitorParkingMaxPassesPerMonth(body.getVisitorParkingMaxPassesPerMonth());
        c.setParkingViolationFineCents(body.getParkingViolationFineCents());
        c.setVotePerUnit(body.isVotePerUnit());
        return communities.save(c);
    }

    @PostMapping("/api/community/invite-code")
    @Transactional
    public Community regenerateInviteCode() {
        CurrentUser.requireAdmin();
        Community c = current();
        c.setInviteCode(newCode());
        return c;
    }

    /** Platform owner creates a new community with its first administrator. */
    @PostMapping("/api/platform/communities")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Community create(@Valid @RequestBody NewCommunity req) {
        if (CurrentUser.role() != Role.SUPER_ADMIN) throw ApiException.forbidden();
        if (users.existsByEmailIgnoreCase(req.adminEmail())) throw ApiException.conflict("Admin email already in use");
        Community c = new Community();
        c.setName(req.name());
        c.setType(req.type() == null ? Community.Type.HOA : req.type());
        c.setCity(req.city());
        c.setState(req.state());
        c.setInviteCode(newCode());
        communities.save(c);
        User admin = new User();
        admin.setCommunityId(c.getId());
        admin.setEmail(req.adminEmail().toLowerCase());
        admin.setFirstName(req.adminFirstName());
        admin.setLastName(req.adminLastName());
        admin.setRole(Role.ADMIN);
        admin.setPasswordHash(encoder.encode(req.adminPassword()));
        users.save(admin);
        return c;
    }

    @GetMapping("/api/platform/communities")
    public List<Community> all() {
        if (CurrentUser.role() != Role.SUPER_ADMIN) throw ApiException.forbidden();
        return communities.findAll();
    }

    // ---------- people ----------

    @GetMapping("/api/users")
    public Page<User> users(@RequestParam(required = false) String q, Pageable pageable) {
        CurrentUser.requireStaff();
        return users.search(CurrentUser.communityId(), q == null || q.isBlank() ? null : q.trim(), pageable);
    }

    @PostMapping("/api/users")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public User invite(@Valid @RequestBody InviteUser req) {
        CurrentUser.requireAdmin();
        if (users.existsByEmailIgnoreCase(req.email())) throw ApiException.conflict("Email already in use");
        Role role = req.role() == null ? Role.RESIDENT : req.role();
        if (role == Role.SUPER_ADMIN) throw ApiException.forbidden();
        User u = new User();
        u.setCommunityId(CurrentUser.communityId());
        u.setEmail(req.email().toLowerCase());
        u.setFirstName(req.firstName());
        u.setLastName(req.lastName());
        u.setPhone(req.phone());
        u.setRole(role);
        u.setUnitId(req.unitId());
        u.setResidentType(req.residentType());
        u.setPasswordHash(encoder.encode(req.tempPassword()));
        return users.save(u);
    }

    @PutMapping("/api/users/{id}")
    @Transactional
    public User updateUser(@PathVariable Long id, @RequestBody UserAdminUpdate req) {
        CurrentUser.requireAdmin();
        User u = users.findByIdAndCommunityId(id, CurrentUser.communityId()).orElseThrow(() -> ApiException.notFound("User"));
        if (req.role() != null && req.role() != Role.SUPER_ADMIN) u.setRole(req.role());
        if (req.unitId() != null) u.setUnitId(req.unitId());
        if (req.residentType() != null) u.setResidentType(req.residentType());
        if (req.active() != null) u.setActive(req.active());
        if (req.phone() != null) u.setPhone(req.phone());
        return u;
    }

    /** Resident directory: only people who opted in; shows name, unit and phone. */
    @GetMapping("/api/directory")
    public Page<User> directory(Pageable pageable) {
        return users.directory(CurrentUser.communityId(), pageable);
    }

    private String newCode() {
        StringBuilder sb = new StringBuilder(8);
        for (int i = 0; i < 8; i++) sb.append(CODE_CHARS.charAt(random.nextInt(CODE_CHARS.length())));
        return sb.toString();
    }

    // ---------- units ----------

    @RestController
    @RequestMapping("/api/units")
    public static class UnitController extends CommunityCrudController<Unit> {
        public UnitController(UnitRepository repo) {
            super(repo, "Unit");
        }

        @Override
        protected void beforeCreate(Unit u) {
            CurrentUser.requireAdmin();
        }

        @Override
        protected void beforeUpdate(Unit existing, Unit incoming) {
            CurrentUser.requireAdmin();
        }
    }
}
