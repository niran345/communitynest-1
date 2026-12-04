package com.communitynest.amenities;

import com.communitynest.auth.CurrentUser;
import com.communitynest.common.ApiException;
import com.communitynest.common.CommunityCrudController;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/amenities")
public class AmenityController extends CommunityCrudController<Amenity> {


    public AmenityController(AmenityRepository repo) {
        super(repo, "Amenity");
    }

    @Override
    protected boolean adminOnlyWrite() {
        return true;
    }
}
