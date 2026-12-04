package com.communitynest.amenities;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/bookings")
public class AmenityBookingController extends CommunityCrudController<AmenityBooking> {

    private final AmenityRepository amenities;
    private final AmenityBookingRepository bookings;
    private final com.communitynest.billing.BillingService billing;

    public AmenityBookingController(AmenityBookingRepository repo, AmenityRepository amenities, AmenityBookingRepository bookings, com.communitynest.billing.BillingService billing) {
        super(repo, "AmenityBooking");
        this.amenities = amenities;
        this.bookings = bookings;
        this.billing = billing;
    }

    @Override
    protected boolean residentsMayCreate() {
        return true;
    }

    @Override
    protected String[] residentProtectedFields() {
        return new String[]{"status", "invoiceId"};
    }

    @Override
    protected void beforeCreate(AmenityBooking b) {
        Amenity a = amenities.findByIdAndCommunityId(b.getAmenityId(), CurrentUser.communityId())
                .filter(Amenity::isActive).orElseThrow(() -> ApiException.notFound("Amenity"));
        if (!b.getEndsAt().isAfter(b.getStartsAt())) throw ApiException.badRequest("End time must be after start time");
        if (b.getStartsAt().isBefore(LocalDateTime.now().minusMinutes(5))) throw ApiException.badRequest("Can't book in the past");
        if (b.getStartsAt().toLocalTime().isBefore(a.getOpensAt()) || b.getEndsAt().toLocalTime().isAfter(a.getClosesAt())
                || !b.getStartsAt().toLocalDate().equals(b.getEndsAt().toLocalDate()) && !"GUEST_SUITE".equals(a.getKind())) {
            throw ApiException.badRequest(a.getName() + " is open " + a.getOpensAt() + "–" + a.getClosesAt());
        }
        long hours = Duration.between(b.getStartsAt(), b.getEndsAt()).toMinutes();
        if (!"GUEST_SUITE".equals(a.getKind()) && hours > a.getMaxHoursPerBooking() * 60L) {
            throw ApiException.badRequest("Maximum booking is " + a.getMaxHoursPerBooking() + " hours");
        }
        int guests = bookings.overlappingGuests(a.getId(), b.getStartsAt(), b.getEndsAt());
        if (guests + Math.max(1, b.getGuests()) > a.getCapacity()) {
            throw ApiException.conflict("That time is full. Please choose another slot.");
        }
        if (b.getUnitId() == null) b.setUnitId(CurrentUser.get().unitId());
        b.setStatus(a.isRequiresApproval() && !CurrentUser.isStaff() ? "PENDING" : "CONFIRMED");
    }

    @Override
    protected void afterCreate(AmenityBooking b) {
        Amenity a = amenities.findById(b.getAmenityId()).orElseThrow();
        if (a.getFeeCents() > 0 && b.getUnitId() != null) {
            var inv = billing.charge(b.getCommunityId(), b.getUnitId(), null, a.getName() + " booking " + b.getStartsAt().toLocalDate(),
                    "AMENITY", a.getFeeCents(), b.getStartsAt().toLocalDate(), "BOOKING", b.getId());
            b.setInvoiceId(inv.getId());
        }
    }
}
