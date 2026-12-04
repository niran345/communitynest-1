package com.communitynest.stay;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Short-stay reservation for a nightly unit (guest suite, furnished rental, vacation home). */
@Entity
@Table(name = "reservations", indexes = {
        @Index(name = "ix_reservations_communityid", columnList = "communityId"),
        @Index(name = "ix_reservations_unitid", columnList = "unitId"),
        @Index(name = "ix_reservations_checkin", columnList = "checkIn")
})
@Getter
@Setter
public class Reservation extends CommunityEntity {

    @NotNull
    private Long unitId;
    @NotBlank
    @Column(length = 120)
    private String guestName;
    @Email
    private String guestEmail;
    @Column(length = 30)
    private String guestPhone;
    private int guests = 1;
    @NotNull
    private LocalDate checkIn;
    @NotNull
    private LocalDate checkOut;
    private long nightlyRateCents;
    private long cleaningFeeCents;
    private long taxCents;
    private long totalCents;
    private long paidCents;
    /** INQUIRY, BOOKED, CHECKED_IN, CHECKED_OUT, CANCELLED, NO_SHOW */
    @Column(length = 12)
    private String status = "BOOKED";
    /** DIRECT, AIRBNB, VRBO, BOOKING_COM, EXPEDIA, RESIDENT_GUEST, OTHER */
    @Column(length = 15)
    private String source = "DIRECT";
    @Column(length = 60)
    private String externalRef;
    /** Hosting resident's unit when a resident books the guest suite for family. */
    private Long hostUnitId;
    private Instant checkedInAt;
    private Instant checkedOutAt;
    /** Door / lockbox code sent to the guest (smart-lock integration via webhook). */
    @Column(length = 10)
    private String accessCode;
    @Column(length = 1000)
    private String notes;
}
