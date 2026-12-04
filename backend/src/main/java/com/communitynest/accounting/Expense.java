package com.communitynest.accounting;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Money paid out: vendor bills, utilities, insurance, reserve contributions. */
@Entity
@Table(name = "expenses", indexes = {
        @Index(name = "ix_expenses_communityid", columnList = "communityId"),
        @Index(name = "ix_expenses_date", columnList = "date"),
        @Index(name = "ix_expenses_category", columnList = "category")
})
@Getter
@Setter
public class Expense extends CommunityEntity {

    @NotNull
    private LocalDate date;
    private Long vendorId;
    /** LANDSCAPING, REPAIRS, UTILITIES, INSURANCE, MANAGEMENT, SECURITY, CLEANING, LEGAL, TAXES, RESERVE, MORTGAGE, SUPPLIES, OTHER */
    @NotBlank
    @Column(length = 30)
    private String category;
    @Positive
    private long amountCents;
    /** Unit the expense belongs to (for owner statements); empty = common area. */
    private Long unitId;
    @Column(length = 300)
    private String description;
    private String receiptKey;
    /** CHECK, ACH, CARD, CASH, OTHER */
    @Column(length = 12)
    private String paymentMethod = "ACH";
    @Column(length = 60)
    private String reference;
    /** Chart-of-accounts code used for QuickBooks / Xero export. */
    @Column(length = 30)
    private String glAccount;
    private Long maintenanceRequestId;
}
