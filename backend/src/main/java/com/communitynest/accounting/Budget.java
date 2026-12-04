package com.communitynest.accounting;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Annual budget line by category (compared with actual expenses in reports). */
@Entity
@Table(name = "budgets", indexes = {
        @Index(name = "ix_budgets_communityid", columnList = "communityId"),
        @Index(name = "ix_budgets_fiscalyear", columnList = "fiscalYear")
})
@Getter
@Setter
public class Budget extends CommunityEntity {

    private int fiscalYear;
    @NotBlank
    @Column(length = 30)
    private String category;
    /** INCOME or EXPENSE */
    @Column(length = 10)
    private String kind = "EXPENSE";
    @PositiveOrZero
    private long annualAmountCents;
    @Column(length = 500)
    private String notes;
}
