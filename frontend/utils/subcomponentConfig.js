/**
 * Subcomponent (Part) Configuration
 * Maps components to their subcomponents based on CSV structure
 * 
 * Rules:
 * - Every component has at least one subcomponent (Part)
 * - Gearboxes have multiple subcomponents based on stages
 * - Compressor Two Stages has multiple subcomponents
 * - All other components use their own name as the subcomponent
 */

/**
 * Explicit subcomponent mappings for components with multiple parts
 */
export const SUBCOMPONENT_MAPPING = {
    // Gearbox variations with stage-based subcomponents
    'Gearbox - Single Stage': ['Input Shaft', 'Output Shaft'],
    'Gearbox - Two stages': ['Input Shaft', 'Intermediate Shaft', 'Output Shaft'],  // ✅ Fixed - lowercase s
    'Gearbox - Three stages': ['Input Shaft', '1st Intermediate Shaft', '2nd Intermediate Shaft', 'Output Shaft'],  // ✅ Fixed
    'Gearbox - Four stages': ['Input Shaft', '1st Intermediate Shaft', '2nd Intermediate Shaft', '3rd Intermediate Shaft', 'Output Shaft'],  // ✅ Fixed
    
    // Compressor with multiple stages
    'Compressor - Two Stages': ['1st Stage Shaft', '2nd Stage Shaft'],
    
    // All other components will default to using their component name as subcomponent
};

/**
 * Get subcomponents for a given component type
 * @param {string} componentType - The component type name
 * @returns {Array<string>} Array of subcomponent names
 */
export const getSubcomponentsForComponent = (componentType) => {
    // Check if component has explicit subcomponent mapping
    if (SUBCOMPONENT_MAPPING[componentType]) {
        return SUBCOMPONENT_MAPPING[componentType];
    }
    
    // Default behavior: use component name as single subcomponent
    // This ensures every component has at least one subcomponent
    return [componentType];
};

/**
 * Calculate total number of subcomponents for an array of components
 * @param {Array<string>} components - Array of component type names
 * @returns {number} Total subcomponent count
 */
export const getTotalSubcomponentCount = (components) => {
    return components.reduce((total, componentType) => {
        return total + getSubcomponentsForComponent(componentType).length;
    }, 0);
};

/**
 * Get detailed subcomponent breakdown for preview/display
 * @param {Array<string>} components - Array of component type names
 * @returns {Array<Object>} Array of {component, subcomponents, count}
 */
export const getSubcomponentBreakdown = (components) => {
    return components.map(componentType => {
        const subcomponents = getSubcomponentsForComponent(componentType);
        return {
            component: componentType,
            subcomponents: subcomponents,
            count: subcomponents.length
        };
    });
};

/**
 * Check if a component has multiple subcomponents
 * @param {string} componentType - The component type name
 * @returns {boolean} True if component has more than one subcomponent
 */
export const hasMultipleSubcomponents = (componentType) => {
    return getSubcomponentsForComponent(componentType).length > 1;
};

/**
 * Validate that all component types have subcomponent mappings
 * (This is automatically true since we have a default fallback)
 * @param {Array<string>} componentTypes - Array of component type names
 * @returns {Object} Validation result {isValid: boolean, missing: Array}
 */
export const validateSubcomponentMappings = (componentTypes) => {
    // All component types are valid since we have default fallback
    return {
        isValid: true,
        missing: []
    };
};