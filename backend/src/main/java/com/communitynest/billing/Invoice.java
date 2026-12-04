package com.communitynest.billing;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** A charge to a unit: dues, rent, fines, amenity fees, utilities. Paid online (Stripe) or recorded manually. */
@Entity
@Table(name = "invoices", indexes = {
        @Index(name = "ix_invoices_communityid", columnList = "communityId"),
        @Index(name = "ix_invoices_unitid", columnList = "unitId"),
        @Index(name = "ix_invoices_status", columnList = "status"),
        @Index(name = "ix_invoices_duedate", columnList = "dueDate")
})
@Getter
@Setter
public class Invoice extends CommunityEntity {

    @NotNull
    private Long unitId;
    private Long leaseId;
    @Column(length = 30)
    private String number;
    @NotBlank
    @Column(length = 200)
    private String description;
    /** DUES, RENT, LATE_FEE, FINE, AMENITY, PARKING, UTILITY, SPECIAL_ASSESSMENT, DEPOSIT, SHORT_STAY, OTHER */
    @Column(length = 30)
    private String category = "DUES";
    @Positive
    private long amountCents;
    private long paidCents = 0;
    @NotNull
    private LocalDate dueDate;
    /** OPEN, PARTIAL, PAID, OVERDUE, VOID */
    @Column(length = 12)
    private String status = "OPEN";
    private boolean lateFeeApplied = false;
    private int reminderCount = 0;
    private Instant lastReminderAt;
    /** What created the charge, e.g. RECURRING, VIOLATION, BOOKING, RESERVATION, MANUAL. */
    @Column(length = 20)
    private String sourceType = "MANUAL";
    private Long sourceId;

    public long balanceCents() {
        return amountCents - paidCents;
    }
}
