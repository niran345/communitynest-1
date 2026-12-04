package com.communitynest.marketplace;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/listings")
public class ListingController extends CommunityCrudController<Listing> {


    public ListingController(ListingRepository repo) {
        super(repo, "Listing");
    }

    @Override
    protected boolean residentsMayCreate() {
        return true;
    }
}
