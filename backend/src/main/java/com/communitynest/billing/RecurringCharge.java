package com.communitynest.billing;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Repeating charge (rent, dues, parking space, storage) that creates invoices automatically. */
@Entity
@Table(name = "recurring_charges", indexes = {
        @Index(name = "ix_recurring_charges_communityid", columnList = "communityId"),
        @Index(name = "ix_recurring_charges_unitid", columnList = "unitId"),
        @Index(name = "ix_recurring_charges_nextrundate", columnList = "nextRunDate")
})
@Getter
@Setter
public class RecurringCharge extends CommunityEntity {

    @NotNull
    private Long unitId;
    private Long leaseId;
    @NotBlank
    @Column(length = 200)
    private String description;
    @Column(length = 30)
    private String category = "DUES";
    @Positive
    private long amountCents;
    /** MONTHLY, QUARTERLY, ANNUAL */
    @Column(length = 12)
    private String frequency = "MONTHLY";
    @NotNull
    private LocalDate nextRunDate;
    private LocalDate endDate;
    /** Days after the run date the invoice is due. */
    private int dueInDays = 10;
    private boolean active = true;
}
