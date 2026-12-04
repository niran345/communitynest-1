package com.communitynest.common;

import com.communitynest.auth.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.beans.BeanUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/**
 * Reusable, tenant-safe REST endpoints for a community-scoped entity:
 * GET list (paged, filter by mine), GET one, POST, PUT, DELETE.
 *
 * Permission rules (override the hooks to change them):
 *  - everyone in the community can read (see {@link #canRead})
 *  - staff can create/update/delete
 *  - residents can create/update/delete their own records when the entity implements {@link Owned}
 *    and {@link #residentsMayCreate()} returns true
 */
public abstract class CommunityCrudController<T extends CommunityEntity> {

    protected final CommunityRepository<T> repo;
    private final String label;

    protected CommunityCrudController(CommunityRepository<T> repo, String label) {
        this.repo = repo;
        this.label = label;
    }

    // ----- hooks -----

    protected boolean residentsMayCreate() {
        return false;
    }

    /** Residents only see their own records for private modules (e.g. vehicles, invoices). */
    protected boolean residentsSeeOnlyOwn() {
        return false;
    }

    /**
     * Property that links a record to the signed-in resident when {@link #residentsSeeOnlyOwn()} is on.
     * Defaults to ownerUserId; override with e.g. "tenantUserId" or "unitId".
     */
    protected String residentFilterField() {
        return "ownerUserId";
    }

    protected Object residentFilterValue() {
        return "unitId".equals(residentFilterField()) ? CurrentUser.get().unitId() : CurrentUser.id();
    }

    protected boolean canRead(T entity) {
        if (!residentsSeeOnlyOwn() || CurrentUser.isStaff()) return true;
        Object v = new org.springframework.beans.BeanWrapperImpl(entity).getPropertyValue(residentFilterField());
        return v != null && v.equals(residentFilterValue());
    }

    /** Optional extra list filter, e.g. hide staff-only documents from residents. */
    protected Specification<T> extraFilter() {
        return null;
    }

    /** When true, residents, owners and vendors can't read this module at all (e.g. expenses, gate logs). */
    protected boolean staffOnlyRead() {
        return false;
    }

    /** When true, only ADMIN/MANAGER (not all staff) may create, update or delete. */
    protected boolean adminOnlyWrite() {
        return false;
    }

    protected void beforeCreate(T entity) {
    }

    protected void afterCreate(T entity) {
    }

    protected void beforeUpdate(T existing, T incoming) {
    }

    /** Fields residents may not change on their own records (e.g. status, fine amounts). */
    protected String[] residentProtectedFields() {
        return new String[0];
    }

    // ----- endpoints -----

    @GetMapping
    @Transactional(readOnly = true)
    public Page<T> list(@RequestParam(defaultValue = "false") boolean mine,
                        @PageableDefault(size = 50, sort = "id", direction = org.springframework.data.domain.Sort.Direction.DESC) Pageable pageable) {
        if (staffOnlyRead()) CurrentUser.requireStaff();
        Long cid = CurrentUser.communityId();
        Specification<T> spec = (root, q, cb) -> cb.equal(root.get("communityId"), cid);
        boolean onlyOwn = mine || (residentsSeeOnlyOwn() && !CurrentUser.isStaff());
        if (onlyOwn) {
            String field = residentFilterField();
            boolean hasField = !"ownerUserId".equals(field) || Owned.class.isAssignableFrom(entityClass());
            if (hasField) {
                Object value = residentFilterValue();
                if (value == null) return Page.empty(pageable);
                spec = spec.and((root, q, cb) -> cb.equal(root.get(field), value));
            }
        }
        Specification<T> extra = extraFilter();
        if (extra != null) spec = spec.and(extra);
        return repo.findAll(spec, pageable);
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public T get(@PathVariable Long id) {
        if (staffOnlyRead()) CurrentUser.requireStaff();
        T e = find(id);
        if (!canRead(e)) throw ApiException.forbidden();
        return e;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public T create(@Valid @RequestBody T body) {
        boolean staff = CurrentUser.isStaff();
        if (adminOnlyWrite() && !CurrentUser.isAdmin()) throw ApiException.forbidden();
        if (!staff && !(residentsMayCreate() && body instanceof Owned)) throw ApiException.forbidden();
        body.setId(null);
        body.setCommunityId(CurrentUser.communityId());
        if (body instanceof Owned o && (!staff || o.getOwnerUserId() == null)) {
            o.setOwnerUserId(CurrentUser.id());
        }
        if (!staff) resetProtectedFields(body);
        beforeCreate(body);
        T saved = repo.save(body);
        afterCreate(saved);
        return saved;
    }

    @PutMapping("/{id}")
    @Transactional
    public T update(@PathVariable Long id, @Valid @RequestBody T body) {
        T existing = find(id);
        requireWrite(existing);
        beforeUpdate(existing, body);
        String[] ignore = CurrentUser.isStaff()
                ? new String[]{"id", "communityId", "createdAt", "updatedAt"}
                : concat(new String[]{"id", "communityId", "createdAt", "updatedAt", "ownerUserId"}, residentProtectedFields());
        BeanUtils.copyProperties(body, existing, ignore);
        return repo.save(existing);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable Long id) {
        T existing = find(id);
        requireWrite(existing);
        repo.delete(existing);
    }

    // ----- helpers -----

    protected T find(Long id) {
        return repo.findByIdAndCommunityId(id, CurrentUser.communityId())
                .orElseThrow(() -> ApiException.notFound(label));
    }

    protected boolean isOwner(T e) {
        return e instanceof Owned o && CurrentUser.id().equals(o.getOwnerUserId());
    }

    /** Residents can't set staff-controlled fields (status, fines...) when creating: they get the defaults. */
    private void resetProtectedFields(T body) {
        String[] fields = residentProtectedFields();
        if (fields.length == 0) return;
        try {
            Object fresh = body.getClass().getDeclaredConstructor().newInstance();
            var src = new org.springframework.beans.BeanWrapperImpl(fresh);
            var dst = new org.springframework.beans.BeanWrapperImpl(body);
            for (String f : fields) dst.setPropertyValue(f, src.getPropertyValue(f));
        } catch (ReflectiveOperationException ex) {
            throw new IllegalStateException(ex);
        }
    }

    protected void requireWrite(T e) {
        if (adminOnlyWrite() && !CurrentUser.isAdmin()) throw ApiException.forbidden();
        if (CurrentUser.isStaff()) return;
        if (residentsMayCreate() && isOwner(e)) return;
        throw ApiException.forbidden();
    }

    @SuppressWarnings("unchecked")
    private Class<T> entityClass() {
        var type = (java.lang.reflect.ParameterizedType) findGenericSuperclass(getClass());
        return (Class<T>) type.getActualTypeArguments()[0];
    }

    private static java.lang.reflect.Type findGenericSuperclass(Class<?> c) {
        while (c != null && c.getSuperclass() != CommunityCrudController.class) {
            c = c.getSuperclass();
        }
        if (c == null) throw new IllegalStateException("Controller must extend CommunityCrudController directly");
        return c.getGenericSuperclass();
    }

    private static String[] concat(String[] a, String[] b) {
        String[] r = new String[a.length + b.length];
        System.arraycopy(a, 0, r, 0, a.length);
        System.arraycopy(b, 0, r, a.length, b.length);
        return r;
    }
}
