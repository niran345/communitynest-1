package com.communitynest.auth;

import com.communitynest.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class CurrentUser {

    private CurrentUser() {
    }

    public static AuthPrincipal get() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AuthPrincipal p)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Please sign in");
        }
        return p;
    }

    public static Long id() {
        return get().userId();
    }

    public static Long communityId() {
        return get().communityId();
    }

    public static Role role() {
        return get().role();
    }

    public static boolean isStaff() {
        return get().role().isStaff();
    }

    public static boolean isAdmin() {
        return get().role().isAdmin();
    }

    public static void requireStaff() {
        if (!isStaff()) throw ApiException.forbidden();
    }

    public static void requireAdmin() {
        if (!isAdmin()) throw ApiException.forbidden();
    }
}
