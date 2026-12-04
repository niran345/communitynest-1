package com.communitynest.community;

import com.communitynest.common.CommunityEntity;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

/** A home, lot, condo or apartment. Residents, vehicles, invoices and votes attach to units. */
@Entity
@Table(name = "units", indexes = @Index(name = "ix_units_community", columnList = "communityId"),
        uniqueConstraints = @UniqueConstraint(name = "ux_unit_number", columnNames = {"communityId", "building", "number"}))
@Getter
@Setter
public class Unit extends CommunityEntity {

    @NotBlank
    @Column(nullable = false, length = 30)
    private String number;

    @Column(length = 60)
    private String building = "";

    private String street;

    /** SINGLE_FAMILY, TOWNHOME, CONDO, APARTMENT, LOT */
    @Column(length = 20)
    private String unitType = "SINGLE_FAMILY";

    private Integer bedrooms;
    private Integer squareFeet;

    /** OWNER_OCCUPIED, RENTED, VACANT */
    @Column(length = 20)
    private String occupancy = "OWNER_OCCUPIED";

    /** Overrides the community default when set. */
    private Long monthlyDuesCents;

    /** Voting weight (e.g. percentage interest in a condo). Defaults to 1. */
    private double voteWeight = 1.0;

    private int parkingSpacesAssigned = 0;

    /** Landlord / investor owner who receives owner statements (user with OWNER role). */
    private Long ownerUserId;

    // ----- short-stay / hospitality -----
    /** Unit is rented by the night (guest suite, furnished rental, vacation unit). */
    private boolean shortStay = false;
    private long nightlyRateCents = 0;
    private long cleaningFeeCents = 0;
    private int maxGuests = 4;
    /** Occupancy / lodging tax, in basis points (e.g. 1200 = 12%). */
    private int lodgingTaxBps = 0;

    @Column(length = 1000)
    private String notes;
}
