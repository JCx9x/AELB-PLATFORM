-- Añade las categorías de base (Prebenjamín a Cadete) y la modalidad adaptada.
-- Solo amplía los enums y crea las dos categorías adaptadas; es seguro volver a ejecutarla.
ALTER TABLE categories
    MODIFY COLUMN age_category ENUM(
        'PREBENJAMIN','BENJAMIN','ALEVIN','INFANTIL','CADETE_MASCULINO','CADETE_FEMENINO',
        'SUB_JUNIOR','JUNIOR','YOUTH','AMATEUR','SENIOR','MASTER',
        'GRAND_MASTER','SENIOR_GRAND_MASTER','SUPER_SENIOR_GRAND_MASTER','ADAPTADA'
    ) NULL;

ALTER TABLE championship_age_category_prices
    MODIFY COLUMN age_category ENUM(
        'PREBENJAMIN','BENJAMIN','ALEVIN','INFANTIL','CADETE_MASCULINO','CADETE_FEMENINO',
        'SUB_JUNIOR','JUNIOR','YOUTH','AMATEUR','SENIOR','MASTER',
        'GRAND_MASTER','SENIOR_GRAND_MASTER','SUPER_SENIOR_GRAND_MASTER','ADAPTADA'
    ) NOT NULL;

-- Modalidad adaptada: brazo derecho e izquierdo, sin límite de edad y peso libre.
INSERT INTO categories (id, name, gender, arm_side, weight_limit, age_group, age_category, shift) VALUES
    (UUID(), 'Adaptada Open Derecho',   'OPEN', 'RIGHT', NULL, 'ADAPTADA', 'ADAPTADA', 'MORNING'),
    (UUID(), 'Adaptada Open Izquierdo', 'OPEN', 'LEFT',  NULL, 'ADAPTADA', 'ADAPTADA', 'MORNING')
ON DUPLICATE KEY UPDATE
    gender = VALUES(gender), arm_side = VALUES(arm_side), weight_limit = VALUES(weight_limit),
    age_group = VALUES(age_group), age_category = VALUES(age_category), shift = VALUES(shift);
