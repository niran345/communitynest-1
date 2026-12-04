package com.communitynest.auth;

public enum Role {
    /** Platform owner: can create and manage communities. */
    SUPER_ADMIN,
    /** Board member / community administrator. */
    ADMIN,
    /** Property or community manager. */
    MANAGER,
    /** Landlord / unit owner who rents out units and receives owner statements. */
    OWNER,
    /** Maintenance and office staff. */
    STAFF,
    /** Outside contractor who receives routed work orders. */
    VENDOR,
    /** Gate guard / patrol: visitors, vehicles, parking enforcement. */
    SECURITY,
    /** Owner-occupant, tenant or household member. */
    RESIDENT;

    public boolean isAdmin() {
        return this == SUPER_ADMIN || this == ADMIN || this == MANAGER;
    }

    /** Community-side team members who can see and manage operational records. */
    public boolean isStaff() {
        return this == SUPER_ADMIN || this == ADMIN || this == MANAGER || this == STAFF || this == SECURITY;
    }
}
