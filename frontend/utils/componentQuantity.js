// Component Quantity Utility Functions
// Add these to utils/validation.js or create a new utils/componentQuantity.js file

/**
 * Converts the new component format with quantities to the old format for backward compatibility
 * @param {Array} componentsWithQuantity - Array of {component: string, quantity: number}
 * @returns {Array} Array of component names with naming convention applied
 */
export const expandComponentsWithQuantity = (componentsWithQuantity) => {
    const expandedComponents = [];
    
    componentsWithQuantity.forEach(({ component, quantity }) => {
        if (quantity === 1) {
            // Single component, no suffix needed
            expandedComponents.push(component);
        } else {
            // Multiple components, add suffix _1, _2, etc.
            for (let i = 1; i <= quantity; i++) {
                expandedComponents.push(`${component}_${i}`);
            }
        }
    });
    
    return expandedComponents;
};

/**
 * Converts old format component array to new format with quantities
 * @param {Array} componentNames - Array of component name strings
 * @returns {Array} Array of {component: string, quantity: number}
 */
export const componentsToQuantityFormat = (componentNames) => {
    const componentMap = new Map();
    
    componentNames.forEach(name => {
        // Check if component has quantity suffix (ends with _number)
        const match = name.match(/^(.+)_(\d+)$/);
        
        if (match) {
            const baseName = match[1];
            const quantity = parseInt(match[2]);
            
            if (!componentMap.has(baseName)) {
                componentMap.set(baseName, 0);
            }
            componentMap.set(baseName, Math.max(componentMap.get(baseName), quantity));
        } else {
            // Component without suffix
            if (!componentMap.has(name)) {
                componentMap.set(name, 1);
            }
        }
    });
    
    return Array.from(componentMap.entries()).map(([component, quantity]) => ({
        component,
        quantity
    }));
};

/**
 * Calculates total components including quantities
 * @param {Array} componentsWithQuantity - Array of {component: string, quantity: number}
 * @returns {number} Total number of individual components
 */
export const getTotalComponentCount = (componentsWithQuantity) => {
    return componentsWithQuantity.reduce((sum, { quantity }) => sum + quantity, 0);
};

/**
 * Formats component display text for summary
 * @param {Array} componentsWithQuantity - Array of {component: string, quantity: number}
 * @returns {string} Formatted display text
 */
export const formatComponentSummary = (componentsWithQuantity) => {
    if (!componentsWithQuantity || componentsWithQuantity.length === 0) {
        return 'No components';
    }
    
    const summaryParts = componentsWithQuantity.map(({ component, quantity }) => {
        if (quantity === 1) {
            return component;
        } else {
            return `${component} (×${quantity})`;
        }
    });
    
    return summaryParts.join(', ');
};

/**
 * Validates component quantities
 * @param {Array} componentsWithQuantity - Array of {component: string, quantity: number}
 * @returns {Object} Validation result
 */
export const validateComponentQuantities = (componentsWithQuantity) => {
    const errors = [];
    
    componentsWithQuantity.forEach(({ component, quantity }) => {
        if (!component || typeof component !== 'string') {
            errors.push('Invalid component name');
        }
        
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
            errors.push(`Invalid quantity for ${component}: must be between 1 and 99`);
        }
    });
    
    return {
        isValid: errors.length === 0,
        errors
    };
};

/**
 * Groups components by base name and shows quantities
 * @param {Array} expandedComponents - Array of component names with suffixes
 * @returns {Array} Array of {component: string, quantity: number}
 */
export const groupComponentsByQuantity = (expandedComponents) => {
    const grouped = new Map();
    
    expandedComponents.forEach(componentName => {
        // Check if component has quantity suffix
        const match = componentName.match(/^(.+)_(\d+)$/);
        
        if (match) {
            const baseName = match[1];
            const currentCount = grouped.get(baseName) || 0;
            grouped.set(baseName, currentCount + 1);
        } else {
            // Component without suffix
            const currentCount = grouped.get(componentName) || 0;
            grouped.set(componentName, currentCount + 1);
        }
    });
    
    return Array.from(grouped.entries()).map(([component, quantity]) => ({
        component,
        quantity
    }));
};

/**
 * Merges default components with selected components maintaining quantity format
 * @param {Array} defaultComponents - Array of default component names
 * @param {Array} selectedComponents - Array of {component: string, quantity: number}
 * @returns {Array} Merged array in quantity format
 */
export const mergeComponentsWithDefaults = (defaultComponents, selectedComponents) => {
    const componentMap = new Map();
    
    // Add default components with quantity 1
    defaultComponents.forEach(component => {
        componentMap.set(component, { component, quantity: 1 });
    });
    
    // Override with selected components (which may have different quantities)
    selectedComponents.forEach(item => {
        componentMap.set(item.component, item);
    });
    
    return Array.from(componentMap.values());
};

/**
 * Calculates sensor count for components with quantities
 * @param {Array} componentsWithQuantity - Array of {component: string, quantity: number}
 * @param {Function} getSensorCountForComponent - Function to get sensor count for a component type
 * @returns {number} Total sensor count
 */
export const calculateTotalSensorCount = (componentsWithQuantity, getSensorCountForComponent) => {
    return componentsWithQuantity.reduce((total, { component, quantity }) => {
        const sensorCountPerComponent = getSensorCountForComponent(component);
        return total + (sensorCountPerComponent * quantity);
    }, 0);
};