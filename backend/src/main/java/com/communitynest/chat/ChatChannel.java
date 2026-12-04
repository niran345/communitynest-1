package com.communitynest.chat;

import com.communitynest.common.CommunityEntity;
import com.communitynest.common.Owned;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.Getter;
import lombok.Setter;

import java.time.*;
import java.util.*;

@Entity
@Table(name = "chat_channels", indexes = {
        @Index(name = "ix_chat_channels_communityid", columnList = "communityId")
})
@Getter
@Setter
public class ChatChannel extends CommunityEntity {

    @NotBlank
    @Column(length = 80)
    private String name;
    /** COMMUNITY, BOARD, STAFF, BUILDING, DIRECT, SUPPORT */
    @Column(length = 10)
    private String type = "COMMUNITY";
    @Column(length = 60)
    private String building;
    /** For DIRECT / SUPPORT channels: comma-separated user ids. */
    @Column(length = 500)
    private String memberIds;
    private boolean archived = false;
    private Instant lastMessageAt;
}
