package com.communitynest.maintenance;

import com.communitynest.accounting.Expense;
import com.communitynest.accounting.ExpenseRepository;
import com.communitynest.accounting.VendorRepository;
import com.communitynest.auth.CurrentUser;
import com.communitynest.auth.Role;
import com.communitynest.auth.UserRepository;
import com.communitynest.common.ApiException;
import com.communitynest.integrations.WebhookService;
import com.communitynest.notify.NotificationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Work-order workflow: assign to staff, route to vendors, status updates, comments, cost, rating. */
@RestController
@RequestMapping("/api/requests")
public class MaintenanceActionsController {

    public record Assign(Long staffUserId, Long vendorId, LocalDateTime scheduledFor, String note) {}

    public record StatusChange(@NotBlank String status, String note, Long costCents, Boolean logExpense) {}

    public record NewComment(@NotBlank String body, String photoKey, boolean internalNote) {}

    private static final Set<String> STATUSES = Set.of("OPEN", "ASSIGNED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "CLOSED");

    private final MaintenanceRequestRepository requests;
    private final RequestCommentRepository comments;
    private final VendorRepository vendors;
    private final UserRepository users;
    private final ExpenseRepository expenses;
    private final NotificationService notify;
    private final WebhookService webhooks;

    public MaintenanceActionsController(MaintenanceRequestRepository requests, RequestCommentRepository comments,
                                        VendorRepository vendors, UserRepository users, ExpenseRepository expenses,
                                        NotificationService notify, WebhookService webhooks) {
        this.requests = requests;
        this.comments = comments;
        this.vendors = vendors;
        this.users = users;
        this.expenses = expenses;
        this.notify = notify;
        this.webhooks = webhooks;
    }

    /** Work orders routed to the signed-in vendor. */
    @GetMapping("/assigned")
    public Page<MaintenanceRequest> assignedToMe(@RequestParam(defaultValue = "0") int page) {
        Long me = CurrentUser.id();
        Long cid = CurrentUser.communityId();
        Specification<MaintenanceRequest> spec = (r, q, cb) -> cb.and(cb.equal(r.get("communityId"), cid),
                cb.or(cb.equal(r.get("vendorUserId"), me), cb.equal(r.get("assignedToUserId"), me)));
        return requests.findAll(spec, PageRequest.of(page, 50, Sort.by(Sort.Direction.DESC, "id")));
    }

    @PostMapping("/{id}/assign")
    @Transactional
    public MaintenanceRequest assign(@PathVariable Long id, @RequestBody Assign req) {
        CurrentUser.requireStaff();
        MaintenanceRequest r = find(id);
        if (req.staffUserId() != null) {
            users.findByIdAndCommunityId(req.staffUserId(), r.getCommunityId()).orElseThrow(() -> ApiException.notFound("Staff member"));
            r.setAssignedToUserId(req.staffUserId());
            notify.toUser(r.getCommunityId(), req.staffUserId(), "Work order assigned to you", r.getTitle(), "requests");
        }
        if (req.vendorId() != null) {
            var v = vendors.findByIdAndCommunityId(req.vendorId(), r.getCommunityId()).orElseThrow(() -> ApiException.notFound("Vendor"));
            r.setVendorId(v.getId());
            r.setVendorUserId(v.getUserId());
            if (v.getUserId() != null) {
                notify.toUser(r.getCommunityId(), v.getUserId(), "New work order", r.getTitle()
                        + (r.getLocation() == null ? "" : " · " + r.getLocation()), "requests");
            }
        }
        if (req.scheduledFor() != null) r.setScheduledFor(req.scheduledFor());
        r.setStatus("ASSIGNED");
        addComment(r, "Assigned" + (req.vendorId() != null ? " to vendor" : "") +
                (req.scheduledFor() != null ? ", scheduled " + req.scheduledFor() : "") +
                (req.note() == null ? "" : ". " + req.note()), false);
        notify.toUser(r.getCommunityId(), r.getOwnerUserId(), "Your request is assigned", r.getTitle()
                + (req.scheduledFor() != null ? " · visit " + req.scheduledFor().toLocalDate() : ""), "requests");
        return r;
    }

    @PostMapping("/{id}/status")
    @Transactional
    public MaintenanceRequest status(@PathVariable Long id, @Valid @RequestBody StatusChange req) {
        MaintenanceRequest r = find(id);
        boolean isVendor = CurrentUser.id().equals(r.getVendorUserId()) || CurrentUser.id().equals(r.getAssignedToUserId());
        if (!CurrentUser.isStaff() && !isVendor) throw ApiException.forbidden();
        if (!STATUSES.contains(req.status())) throw ApiException.badRequest("Unknown status");
        r.setStatus(req.status());
        if (req.costCents() != null) r.setCostCents(req.costCents());
        if ("RESOLVED".equals(req.status()) || "CLOSED".equals(req.status())) r.setResolvedAt(Instant.now());
        addComment(r, "Status: " + req.status().replace('_', ' ').toLowerCase() + (req.note() == null ? "" : ". " + req.note()), false);
        if (Boolean.TRUE.equals(req.logExpense()) && r.getCostCents() > 0 && CurrentUser.isAdmin()) {
            Expense e = new Expense();
            e.setCommunityId(r.getCommunityId());
            e.setDate(LocalDate.now());
            e.setVendorId(r.getVendorId());
            e.setCategory("REPAIRS");
            e.setAmountCents(r.getCostCents());
            e.setUnitId(r.getUnitId());
            e.setDescription("Work order #" + r.getId() + ": " + r.getTitle());
            e.setMaintenanceRequestId(r.getId());
            expenses.save(e);
        }
        notify.toUser(r.getCommunityId(), r.getOwnerUserId(), "Request update: " + req.status().replace('_', ' ').toLowerCase(),
                r.getTitle(), "requests");
        webhooks.publish(r.getCommunityId(), "request.status_changed", Map.of("id", r.getId(), "status", r.getStatus()));
        return r;
    }

    /** Resident rates the repair (1-5) after it's resolved; updates the vendor's average. */
    @PostMapping("/{id}/rate")
    @Transactional
    public MaintenanceRequest rate(@PathVariable Long id, @RequestParam int stars) {
        MaintenanceRequest r = find(id);
        if (!CurrentUser.id().equals(r.getOwnerUserId())) throw ApiException.forbidden();
        r.setRating(Math.max(1, Math.min(5, stars)));
        if (r.getVendorId() != null) {
            vendors.findById(r.getVendorId()).ifPresent(v -> v.setRatingAvg(v.getRatingAvg() == 0 ? r.getRating()
                    : (v.getRatingAvg() * 4 + r.getRating()) / 5.0));
        }
        return r;
    }

    @GetMapping("/{id}/comments")
    public List<RequestComment> comments(@PathVariable Long id) {
        MaintenanceRequest r = find(id);
        boolean staffSide = CurrentUser.isStaff() || CurrentUser.id().equals(r.getVendorUserId());
        return comments.findByRequestIdOrderByIdAsc(r.getId()).stream()
                .filter(c -> staffSide || !c.isInternalNote()).toList();
    }

    @PostMapping("/{id}/comments")
    @Transactional
    public RequestComment comment(@PathVariable Long id, @Valid @RequestBody NewComment req) {
        MaintenanceRequest r = find(id);
        boolean staffSide = CurrentUser.isStaff() || CurrentUser.id().equals(r.getVendorUserId());
        RequestComment c = addComment(r, req.body(), staffSide && req.internalNote());
        c.setPhotoKey(req.photoKey());
        if (staffSide && !req.internalNote()) {
            notify.toUser(r.getCommunityId(), r.getOwnerUserId(), "New message on your request", r.getTitle(), "requests");
        } else if (!staffSide) {
            notify.toRoles(r.getCommunityId(), List.of(Role.MANAGER, Role.STAFF), "Resident replied", r.getTitle(), "requests");
        }
        return c;
    }

    private RequestComment addComment(MaintenanceRequest r, String body, boolean internal) {
        RequestComment c = new RequestComment();
        c.setCommunityId(r.getCommunityId());
        c.setRequestId(r.getId());
        c.setAuthorUserId(CurrentUser.id());
        c.setAuthorName(users.findById(CurrentUser.id()).map(u -> u.fullName()).orElse("Staff"));
        c.setBody(body);
        c.setInternalNote(internal);
        return comments.save(c);
    }

    private MaintenanceRequest find(Long id) {
        MaintenanceRequest r = requests.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Request"));
        Long me = CurrentUser.id();
        if (!CurrentUser.isStaff() && !me.equals(r.getOwnerUserId()) && !me.equals(r.getVendorUserId())
                && !me.equals(r.getAssignedToUserId())) {
            throw ApiException.forbidden();
        }
        return r;
    }
}
