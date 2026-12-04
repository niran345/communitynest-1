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
@Table(name = "chat_messages", indexes = {
        @Index(name = "ix_chat_messages_communityid", columnList = "communityId"),
        @Index(name = "ix_chat_messages_channelid", columnList = "channelId")
})
@Getter
@Setter
public class ChatMessage extends CommunityEntity {

    @NotNull
    private Long channelId;
    private Long senderUserId;
    @Column(length = 120)
    private String senderName;
    @Column(length = 4000)
    private String body;
    private String attachmentKey;
}
