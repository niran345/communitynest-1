package com.communitynest.common;

/** Records a resident can create and manage themselves (requests, bookings, vehicles, passes...). */
public interface Owned {
    Long getOwnerUserId();
    void setOwnerUserId(Long ownerUserId);
}
