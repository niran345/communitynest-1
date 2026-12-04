package com.communitynest.amenities;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Reservation of an amenity time slot. */
@Entity
@Table(name = "amenity_bookings", indexes = {
        @Index(name = "ix_amenity_bookings_communityid", columnList = "communityId"),
        @Index(name = "ix_amenity_bookings_amenityid", columnList = "amenityId"),
        @Index(name = "ix_amenity_bookings_startsat", columnList = "startsAt")
})
@Getter
@Setter
public class AmenityBooking extends CommunityEntity implements Owned {

    @NotNull
    private Long amenityId;
    private Long unitId;
    @NotNull
    private LocalDateTime startsAt;
    @NotNull
    private LocalDateTime endsAt;
    private int guests = 1;
    /** CONFIRMED, PENDING, CANCELLED, REJECTED */
    @Column(length = 10)
    private String status = "CONFIRMED";
    @Column(length = 500)
    private String notes;
    private Long invoiceId;

    /** User who created the record (resident or staff). */
    private Long ownerUserId;
}
