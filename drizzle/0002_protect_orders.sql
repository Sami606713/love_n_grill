-- Orders are permanent business records: block DELETE and TRUNCATE on them.
-- To stop an order, set its status to 'cancelled' or 'rejected' instead.
CREATE OR REPLACE FUNCTION prevent_order_delete() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Orders cannot be deleted (table: %). Cancel the order instead.', TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER orders_no_delete BEFORE DELETE ON orders FOR EACH ROW EXECUTE FUNCTION prevent_order_delete();
--> statement-breakpoint
CREATE TRIGGER orders_no_truncate BEFORE TRUNCATE ON orders FOR EACH STATEMENT EXECUTE FUNCTION prevent_order_delete();
--> statement-breakpoint
CREATE TRIGGER order_items_no_delete BEFORE DELETE ON order_items FOR EACH ROW EXECUTE FUNCTION prevent_order_delete();
--> statement-breakpoint
CREATE TRIGGER order_items_no_truncate BEFORE TRUNCATE ON order_items FOR EACH STATEMENT EXECUTE FUNCTION prevent_order_delete();
--> statement-breakpoint
CREATE TRIGGER order_events_no_delete BEFORE DELETE ON order_events FOR EACH ROW EXECUTE FUNCTION prevent_order_delete();
--> statement-breakpoint
CREATE TRIGGER order_events_no_truncate BEFORE TRUNCATE ON order_events FOR EACH STATEMENT EXECUTE FUNCTION prevent_order_delete();
