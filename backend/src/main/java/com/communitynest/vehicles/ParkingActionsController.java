package com.communitynest.vehicles;

import com.communitynest.auth.CurrentUser;
import com.communitynest.auth.Role;
import com.communitynest.billing.InvoiceRepository;
import com.communitynest.common.ApiException;
import com.communitynest.notify.NotificationService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Resident appeals and staff decisions on parking violations; space assignment. */
@RestController
@RequestMapping("/api")
public class ParkingActionsController {

    public record Appeal(String text) {}

    private final ParkingViolationRepository violations;
    private final ParkingSpaceRepository spaces;
    private final VehicleRepository vehicles;
    private final InvoiceRepository invoices;
    private final NotificationService notify;

    public ParkingActionsController(ParkingViolationRepository violations, ParkingSpaceRepository spaces,
                                    VehicleRepository vehicles, InvoiceRepository invoices, NotificationService notify) {
        this.violations = violations;
        this.spaces = spaces;
        this.vehicles = vehicles;
        this.invoices = invoices;
        this.notify = notify;
    }

    @PostMapping("/parking-violations/{id}/appeal")
    @Transactional
    public ParkingViolation appeal(@PathVariable Long id, @RequestBody Appeal req) {
        ParkingViolation v = find(id);
        if (!CurrentUser.isStaff() && (v.getUnitId() == null || !v.getUnitId().equals(CurrentUser.get().unitId()))) {
            throw ApiException.forbidden();
        }
        if (!"OPEN".equals(v.getStatus())) throw ApiException.badRequest("Only open violations can be appealed");
        v.setAppealText(req.text());
        v.setStatus("APPEALED");
        notify.toRoles(v.getCommunityId(), List.of(Role.ADMIN, Role.MANAGER), "Parking appeal received",
                v.getPlate() + ": " + (req.text() == null ? "" : req.text()), "parking");
        return v;
    }

    /** Board / manager decides an appeal: DISMISSED voids the fine, RESOLVED keeps it. */
    @PostMapping("/parking-violations/{id}/decide")
    @Transactional
    public ParkingViolation decide(@PathVariable Long id, @RequestParam String outcome) {
        CurrentUser.requireAdmin();
        ParkingViolation v = find(id);
        if (!List.of("DISMISSED", "RESOLVED").contains(outcome)) throw ApiException.badRequest("Outcome must be DISMISSED or RESOLVED");
        v.setStatus(outcome);
        if ("DISMISSED".equals(outcome) && v.getInvoiceId() != null) {
            invoices.findById(v.getInvoiceId()).filter(i -> i.getPaidCents() == 0).ifPresent(i -> i.setStatus("VOID"));
        }
        notify.toUnit(v.getCommunityId(), v.getUnitId(), "Parking appeal decision",
                v.getPlate() + ": " + ("DISMISSED".equals(outcome) ? "dismissed — any fine has been removed" : "upheld"), "parking");
        return v;
    }

    /** Assign a space to a unit (and optionally a specific vehicle). */
    @PostMapping("/parking-spaces/{id}/assign")
    @Transactional
    public ParkingSpace assign(@PathVariable Long id, @RequestParam(required = false) Long unitId,
                               @RequestParam(required = false) Long vehicleId) {
        CurrentUser.requireAdmin();
        ParkingSpace s = spaces.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Parking space"));
        s.setAssignedUnitId(unitId);
        s.setStatus(unitId == null ? "AVAILABLE" : "OCCUPIED");
        if (vehicleId != null) {
            vehicles.findByIdAndCommunityId(vehicleId, s.getCommunityId()).ifPresent(v -> v.setParkingSpaceId(s.getId()));
        }
        if (unitId != null) {
            notify.toUnit(s.getCommunityId(), unitId, "Parking space assigned", "Space " + s.getLabel() + " in " + s.getLot(), "parking");
        }
        return s;
    }

    private ParkingViolation find(Long id) {
        return violations.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound("Violation"));
    }
}
