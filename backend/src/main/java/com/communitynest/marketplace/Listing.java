package com.communitynest.marketplace;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Neighbour-to-neighbour marketplace / lost & found post. */
@Entity
@Table(name = "listings", indexes = {
        @Index(name = "ix_listings_communityid", columnList = "communityId")
})
@Getter
@Setter
public class Listing extends CommunityEntity implements Owned {

    @NotBlank
    @Column(length = 140)
    private String title;
    @Column(length = 3000)
    private String description;
    private long priceCents = 0;
    /** FOR_SALE, FREE, WANTED, SERVICES, LOST_FOUND, HOUSING, CARPOOL */
    @Column(length = 12)
    private String category = "FOR_SALE";
    @Column(length = 2000)
    private String photoKeys;
    /** ACTIVE, SOLD, CLOSED */
    @Column(length = 8)
    private String status = "ACTIVE";
    @Column(length = 30)
    private String contactPhone;

    /** User who created the record (resident or staff). */
    private Long ownerUserId;
}
