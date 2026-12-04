package com.communitynest.community;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/** A tenant: one HOA, condo association, apartment complex, gated or 55+ community. */
@Entity
@Table(name = "communities", uniqueConstraints = @UniqueConstraint(name = "ux_community_invite", columnNames = "inviteCode"))
@Getter
@Setter
public class Community {

    public enum Type { HOA, CONDO, APARTMENT, GATED, SENIOR_55, MIXED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 140)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Type type = Type.HOA;

    private String addressLine;
    private String city;
    @Column(length = 2)
    private String state;
    @Column(length = 10)
    private String zip;

    /** IANA zone, e.g. America/New_York. */
    private String timezone = "America/New_York";

    private String logoUrl;
    private String primaryColor = "#2F5BEA";
    private String contactEmail;
    private String contactPhone;

    /** Residents join with this code (or by admin invite). */
    @Column(length = 16)
    private String inviteCode;

    /** Default monthly assessment / rent, in cents. Units may override. */
    private long defaultDuesCents = 25000;

    /** Day of month dues are generated. */
    private int duesDayOfMonth = 1;

    /** Comma-separated module keys the admin turned on, e.g. "dues,requests,amenities,vehicles". Empty = all. */
    @Column(length = 400)
    private String enabledModules = "";

    // Parking rules
    private int maxVehiclesPerUnit = 3;
    private int visitorParkingMaxHours = 72;
    private int visitorParkingMaxPassesPerMonth = 10;
    private long parkingViolationFineCents = 5000;

    /** Votes are counted one per unit (typical HOA) instead of one per person. */
    private boolean votePerUnit = true;

    /** Secret for server-to-server callbacks (e-signature, gate hardware). Never returned by the API. */
    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(length = 60)
    private String integrationKey;

    @CreationTimestamp
    private Instant createdAt;
}
