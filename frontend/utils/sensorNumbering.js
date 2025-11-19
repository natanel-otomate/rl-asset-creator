/**
 * Sensor Numbering Utilities
 * Handles sequential sensor numbering across components based on CSV hierarchy
 */

// Component hierarchy order from CSV (this defines the numbering sequence)
export const COMPONENT_HIERARCHY_ORDER = [
    'Motor',
    'Coupling',
    'Breaking Unit',
    'Gearbox - Single Stage',
    'Gearbox - Two Stages',
    'Gearbox - Three Stages',
    'Gearbox - Four Stages',
    'Pinion',
    'Drive Pulley',
    'Non Drive Pulley',
    'Pump',
    'Fan',
    'Jack Shaft',
    'Crusher',
    'Drum',
    'Compressor - Single Stage',
    'Compressor - Two Stages',
    'Shredder',
    'Trunnion Bearing',
    'Lubrication Pump',
    'Hydraulic Pump',
    'Belt',
    'Crushing Unit / Rock Size',
    'Generator',
    'Transformer',
    'Blade Bearing',
    'Main Bearing',
    'Rotor',
    'Tower',
    'Nacelle',
    'Yaw System',
    'Power Converter',
    'Control System',
    'Hydraulic System'
];



/**
 * Get the hierarchy position of a component
 * @param {string} componentType - The component type name
 * @returns {number} Position in hierarchy (0-based), or 999 if not found
 */
export const getComponentHierarchyPosition = (componentType) => {
    // First try exact match
    const index = COMPONENT_HIERARCHY_ORDER.indexOf(componentType);
    if (index >= 0) {
        return index;
    }
    
    // Handle component variants that should be grouped together
    // All Gearbox variants should be at the same position as "Gearbox - Single Stage"
    if (componentType.startsWith('Gearbox')) {
        const gearboxIndex = COMPONENT_HIERARCHY_ORDER.findIndex(c => c.startsWith('Gearbox'));
        if (gearboxIndex >= 0) {
            return gearboxIndex;
        }
    }
    
    // All Compressor variants should be at the same position as "Compressor - Single Stage"
    if (componentType.startsWith('Compressor')) {
        const compressorIndex = COMPONENT_HIERARCHY_ORDER.findIndex(c => c.startsWith('Compressor'));
        if (compressorIndex >= 0) {
            return compressorIndex;
        }
    }
    
    // Unknown components go to end
    return 999;
};

/**
 * Sort components array by hierarchy order
 * @param {Array<string>} components - Array of component type names
 * @returns {Array<string>} Sorted array
 */
export const sortComponentsByHierarchy = (components) => {
    return [...components].sort((a, b) => {
        return getComponentHierarchyPosition(a) - getComponentHierarchyPosition(b);
    });
};

/**
 * Check if a sensor name contains a number (like "1V", "2H", "2A")
 * @param {string} sensorName - The sensor name
 * @returns {boolean} True if sensor name starts with a number
 */
export const isNumberedSensor = (sensorName) => {
    return /^[0-9]/.test(sensorName);
};

/**
 * Extract the sensor type suffix (V, H, A) from a numbered sensor name
 * @param {string} sensorName - The sensor name (like "1V", "2H")
 * @returns {string} The suffix (like "V", "H", "A") or the original name if not numbered
 */
export const getSensorSuffix = (sensorName) => {
    if (isNumberedSensor(sensorName)) {
        return sensorName.substring(1); // Remove the number prefix
    }
    return sensorName;
};

/**
 * Renumber sensors sequentially across all components
 * Takes an array of components with their sensors and returns them with sequential numbering
 * 
 * @param {Array} componentsWithSensors - Array of objects: {componentType: string, sensors: Array<{name, type}>}
 * @returns {Array} Array of objects with renumbered sensors: {componentType: string, sensors: Array<{originalName, newName, type}>}
 */
export const renumberSensorsSequentially = (componentsWithSensors) => {
    // First, sort components by hierarchy order
    const sortedComponents = [...componentsWithSensors].sort((a, b) => {
        return getComponentHierarchyPosition(a.componentType) - getComponentHierarchyPosition(b.componentType);
    });
    
    let globalCounter = 1; // Global counter for numbered sensors
    
    const result = sortedComponents.map(component => {
        // Group sensors by their original number prefix (1V, 1H are both "1")
        const numberGroups = new Map();
        
        component.sensors.forEach(sensor => {
            if (isNumberedSensor(sensor.name)) {
                const originalNumber = sensor.name.match(/^([0-9]+)/)[1];
                if (!numberGroups.has(originalNumber)) {
                    numberGroups.set(originalNumber, []);
                }
                numberGroups.get(originalNumber).push(sensor);
            }
        });
        
        // Sort the groups by their original number
        const sortedGroups = Array.from(numberGroups.entries()).sort((a, b) => 
            parseInt(a[0]) - parseInt(b[0])
        );
        
        const renumberedSensors = [];
        
        component.sensors.forEach(sensor => {
            if (isNumberedSensor(sensor.name)) {
                // Find which group this sensor belongs to
                const originalNumber = sensor.name.match(/^([0-9]+)/)[1];
                const groupIndex = sortedGroups.findIndex(([num]) => num === originalNumber);
                
                // Calculate new number based on global counter + group index
                const newNumber = globalCounter + groupIndex;
                const suffix = getSensorSuffix(sensor.name);
                const newName = `${newNumber}${suffix}`;
                
                renumberedSensors.push({
                    originalName: sensor.name,
                    newName: newName,
                    type: sensor.type
                });
            } else {
                // Non-numbered sensors keep their original names
                renumberedSensors.push({
                    originalName: sensor.name,
                    newName: sensor.name,
                    type: sensor.type
                });
            }
        });
        
        // Increment global counter by the number of unique number groups
        globalCounter += sortedGroups.length;
        
        return {
            componentType: component.componentType,
            subcomponentName: component.subcomponentName,
            sensors: renumberedSensors
        };
    });
    
    return result;
};

/**
 * Generate sensor ID with sequential numbering
 * @param {string} assetId - The parent asset ID
 * @param {string} componentType - The component type
 * @param {string} sensorName - The new (renumbered) sensor name
 * @returns {string} The sensor ID in format ASSETID_COMPONENTTYPE_SENSORNAME
 */
export const generateSequentialSensorId = (assetId, componentType, sensorName) => {
    const cleanComponent = componentType
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
    
    const cleanSensor = sensorName
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
    
    return `${assetId}_${cleanComponent}_${cleanSensor}`;
};