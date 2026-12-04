package com.communitynest.amenities;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Bookable shared space or resource: pool, clubhouse, gym, guest suite, EV charger. */
@Entity
@Table(name = "amenities", indexes = {
        @Index(name = "ix_amenities_communityid", columnList = "communityId")
})
@Getter
@Setter
public class Amenity extends CommunityEntity {

    @NotBlank
    @Column(length = 120)
    private String name;
    /** POOL, CLUBHOUSE, GYM, TENNIS, PICKLEBALL, BBQ, PARTY_ROOM, GUEST_SUITE, EV_CHARGER, DOG_PARK, OTHER */
    @Column(length = 20)
    private String kind = "OTHER";
    @Column(length = 1000)
    private String description;
    private int capacity = 20;
    private LocalTime opensAt = LocalTime.of(6, 0);
    private LocalTime closesAt = LocalTime.of(22, 0);
    private int maxHoursPerBooking = 2;
    /** Bookings per unit per week, 0 = unlimited. */
    private int maxBookingsPerWeek = 0;
    private long feeCents = 0;
    private long depositCents = 0;
    private boolean requiresApproval = false;
    @Column(length = 2000)
    private String rules;
    private String photoKey;
    private boolean active = true;
}
