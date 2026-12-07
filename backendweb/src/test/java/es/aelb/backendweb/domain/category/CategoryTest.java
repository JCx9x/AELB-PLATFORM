package es.aelb.backendweb.domain.category;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CategoryTest {

    @Test
    void generatesTheTitleFromTheSelectedAttributes() {
        Category category = Category.create(
                Gender.MALE, ArmSide.RIGHT, new BigDecimal("80.00"),
                CompetitionAgeCategory.SENIOR.name(), CompetitionAgeCategory.SENIOR, Shift.MORNING
        );

        assertEquals("Senior Masculino Derecho -80kg", category.getName());
        assertEquals(Shift.AFTERNOON, category.getShift());
    }

    @Test
    void regeneratesTheTitleWhenAttributesChange() {
        Category category = Category.create(
                Gender.FEMALE, ArmSide.LEFT, null,
                CompetitionAgeCategory.AMATEUR.name(), CompetitionAgeCategory.AMATEUR, Shift.MORNING
        );

        category.update(Gender.OPEN, ArmSide.BOTH, new BigDecimal("70.5"),
                CompetitionAgeCategory.JUNIOR.name(), CompetitionAgeCategory.JUNIOR, Shift.AFTERNOON);

        assertEquals("Junior Open Ambos brazos -70.5kg", category.getName());
        assertEquals(Shift.MORNING, category.getShift());
    }

    @Test
    void generatesYouthCategoryTitles() {
        Category category = Category.create(
                Gender.FEMALE, ArmSide.RIGHT, new BigDecimal("45"),
                null, CompetitionAgeCategory.ALEVIN, Shift.AFTERNOON
        );

        assertEquals("Alevín Femenino Derecho -45kg", category.getName());
        assertEquals(Shift.MORNING, category.getShift());
    }

    @Test
    void cadetCategoriesOnlyAcceptTheirGender() {
        Category male = Category.create(Gender.MALE, ArmSide.LEFT, new BigDecimal("60"),
                null, CompetitionAgeCategory.CADETE_MASCULINO, Shift.MORNING);
        Category female = Category.create(Gender.FEMALE, ArmSide.LEFT, new BigDecimal("50"),
                null, CompetitionAgeCategory.CADETE_FEMENINO, Shift.MORNING);

        assertEquals("Cadete Masculino Izquierdo -60kg", male.getName());
        assertEquals("Cadete Femenino Izquierdo -50kg", female.getName());
        assertThrows(Category.GenderNotAllowedException.class, () -> Category.create(Gender.FEMALE, ArmSide.LEFT,
                null, null, CompetitionAgeCategory.CADETE_MASCULINO, Shift.MORNING));
        assertThrows(Category.GenderNotAllowedException.class, () -> Category.create(Gender.OPEN, ArmSide.LEFT,
                null, null, CompetitionAgeCategory.CADETE_FEMENINO, Shift.MORNING));
        assertThrows(Category.GenderNotAllowedException.class, () -> male.update(Gender.FEMALE, ArmSide.LEFT,
                null, null, CompetitionAgeCategory.CADETE_MASCULINO, Shift.MORNING));
    }

    @Test
    void adaptedCategoryIsAlwaysOpenWeight() {
        Category category = Category.create(Gender.OPEN, ArmSide.RIGHT, new BigDecimal("80"),
                null, CompetitionAgeCategory.ADAPTADA, Shift.AFTERNOON);

        assertNull(category.getWeightLimit());
        assertEquals("Adaptada Open Derecho", category.getName());
        assertEquals(Shift.MORNING, category.getShift());
    }
}
