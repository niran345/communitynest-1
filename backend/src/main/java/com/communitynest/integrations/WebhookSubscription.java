package com.communitynest.integrations;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

/** Outgoing webhook: CommunityNest POSTs signed JSON events (e.g. visitor.checked_in, reservation.booked) to this URL. Use it to drive smart locks / gate controllers, Zapier, Make or your own systems. */
@Entity
@Table(name = "webhook_subscriptions", indexes = {
        @Index(name = "ix_webhook_subscriptions_communityid", columnList = "communityId")
})
@Getter
@Setter
public class WebhookSubscription extends CommunityEntity {

    @NotBlank
    @Column(length = 500)
    private String url;
    /** Comma-separated event names, or * for all. */
    @Column(length = 500)
    private String events = "*";
    /** Shared secret for the X-CommunityNest-Signature HMAC-SHA256 header. */
    @Column(length = 80)
    private String secret;
    private boolean active = true;
    private Integer lastStatus;
    private Instant lastDeliveredAt;
}
