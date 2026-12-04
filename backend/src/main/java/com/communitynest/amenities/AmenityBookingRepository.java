package com.communitynest.amenities;

import com.communitynest.common.CommunityRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.List;

public interface AmenityBookingRepository extends CommunityRepository<AmenityBooking> {

    /** Total guests already booked in slots that overlap [start, end). */
    @Query("""
            select coalesce(sum(case when b.guests < 1 then 1 else b.guests end), 0) from AmenityBooking b
            where b.amenityId = :amenityId and b.status in ('CONFIRMED', 'PENDING')
              and b.startsAt < :end and b.endsAt > :start
            """)
    int overlappingGuests(Long amenityId, LocalDateTime start, LocalDateTime end);

    List<AmenityBooking> findTop5ByCommunityIdAndOwnerUserIdAndStartsAtAfterAndStatusNotOrderByStartsAtAsc(
            Long communityId, Long ownerUserId, LocalDateTime after, String status);
}
