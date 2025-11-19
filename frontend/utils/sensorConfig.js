/**
 * Sensor Configuration Utilities
 * Maps component types to their required sensors based on CSV configuration
 */

// Sensor configuration mapping based on CSV structure
const SENSOR_CONFIGURATION = {
    // Motor components
    'Motor': [
        { name: '1V', type: 'Vibration' },
        { name: '1H', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2H', type: 'Vibration' },
        { name: '2A', type: 'Vibration' },
        { name: 'Tachometer', type: 'Tachometer' },
        { name: 'Current', type: 'Current' }
    ],
    
    // Coupling components
    'Coupling': [
        { name: '1V', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
    ],
    
    // Breaking Unit components
    'Breaking Unit': [
        { name: '1V', type: 'Vibration' },
        { name: '1H', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2H', type: 'Vibration' }
    ],
    
    // Gearbox configurations
    'Gearbox - Single Stage': [
        { name: '1V', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2A', type: 'Vibration' },
        { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
    ],
    
    'Gearbox - Two Stages': [
        { name: '1V', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2A', type: 'Vibration' },
        { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
    ],
    
    'Gearbox - Three Stages': [
        { name: '1V', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2A', type: 'Vibration' },
        { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
    ],
    
    'Gearbox - Four Stages': [
        { name: '1V', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2A', type: 'Vibration' },
        { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
    ],
    
    // Additional components
    'Generator': [
        { name: '1V', type: 'Vibration' },
        { name: '1H', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2H', type: 'Vibration' },
        { name: '2A', type: 'Vibration' },
        { name: 'Current', type: 'Current' },
        { name: 'Temperature', type: 'Temperature' }
    ],
    
    'Transformer': [
        { name: '1V', type: 'Vibration' },
        { name: '1H', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2H', type: 'Vibration' },
        { name: 'Current', type: 'Current' },
        { name: 'Temperature', type: 'Temperature' }
    ],
    
    'Blade Bearing': [
        { name: '1V', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2A', type: 'Vibration' },
        { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
    ],
    
    'Main Bearing': [
        { name: '1V', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2A', type: 'Vibration' },
        { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
    ],
    
    'Rotor': [
        { name: '1V', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2A', type: 'Vibration' }
    ],
    
    'Tower': [
        { name: '1V', type: 'Vibration' },
        { name: '1H', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2H', type: 'Vibration' },
        { name: '2A', type: 'Vibration' }
    ],
    
    'Nacelle': [
        { name: '1V', type: 'Vibration' },
        { name: '1H', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2H', type: 'Vibration' }
    ],
    
    'Yaw System': [
        { name: '1V', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2A', type: 'Vibration' }
    ],
    
    'Power Converter': [
        { name: 'Current', type: 'Current' },
        { name: 'Temperature', type: 'Temperature' }
    ],
    
    'Control System': [
        { name: 'Temperature', type: 'Temperature' }
    ],
    
    'Hydraulic System': [
        { name: '1V', type: 'Vibration' },
        { name: 'Pressure', type: 'Pressure' },
        { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
    ],
    
    'Belt': [
        { name: 'Camera', type: 'Camera' }
    ],
    
    'Crushing Unit / Rock Size': [
        { name: 'Camera', type: 'Camera' }
    ]
};

/**
 * Get sensor configuration for a specific component type
 * @param {string} componentType - The component type name
 * @returns {Array} Array of sensor configurations { name, type }
 */
export const getSensorConfigForComponent = (componentType) => {
    // Handle subcomponents (like "Gearbox - Single Stage - Input Shaft")
    // First try exact match
    if (SENSOR_CONFIGURATION[componentType]) {
        return SENSOR_CONFIGURATION[componentType];
    }
    
    // Try to find parent component for subcomponents
    const parentComponent = findParentComponent(componentType);
    if (parentComponent && SENSOR_CONFIGURATION[parentComponent]) {
        return SENSOR_CONFIGURATION[parentComponent];
    }
    
    // Default fallback - basic vibration sensors
    console.warn(`No sensor configuration found for component type: ${componentType}. Using default configuration.`);
    return [
        { name: '1V', type: 'Vibration' },
        { name: '1H', type: 'Vibration' },
        { name: '2V', type: 'Vibration' },
        { name: '2H', type: 'Vibration' },
        { name: '2A', type: 'Vibration' }
    ];
};

/**
 * Find parent component for subcomponents
 * @param {string} componentType - The component type name
 * @returns {string|null} Parent component name or null if not found
 */
const findParentComponent = (componentType) => {
    // Handle gearbox subcomponents
    if (componentType.includes('Gearbox - Single Stage')) {
        return 'Gearbox - Single Stage';
    }
    if (componentType.includes('Gearbox - Two Stages')) {
        return 'Gearbox - Two Stages';
    }
    if (componentType.includes('Gearbox - Three Stages')) {
        return 'Gearbox - Three Stages';
    }
    if (componentType.includes('Gearbox - Four Stages')) {
        return 'Gearbox - Four Stages';
    }
    
    return null;
};

/**
 * Get all unique sensor types used across all component configurations
 * @returns {Array<string>} Array of unique sensor type names
 */
export const getAllSensorTypes = () => {
    const sensorTypes = new Set();
    
    Object.values(SENSOR_CONFIGURATION).forEach(sensors => {
        sensors.forEach(sensor => {
            sensorTypes.add(sensor.type);
        });
    });
    
    return Array.from(sensorTypes);
};

/**
 * Validate if a component type has sensor configuration
 * @param {string} componentType - The component type name
 * @returns {boolean} True if configuration exists
 */
export const hasComponentConfiguration = (componentType) => {
    return !!SENSOR_CONFIGURATION[componentType] || !!findParentComponent(componentType);
};

/**
 * Get statistics about sensor configuration
 * @returns {Object} Statistics object
 */
export const getSensorConfigStats = () => {
    const componentCount = Object.keys(SENSOR_CONFIGURATION).length;
    const allSensorTypes = getAllSensorTypes();
    const totalSensors = Object.values(SENSOR_CONFIGURATION)
        .reduce((sum, sensors) => sum + sensors.length, 0);
    
    return {
        componentCount,
        sensorTypeCount: allSensorTypes.length,
        totalSensors,
        averageSensorsPerComponent: Math.round(totalSensors / componentCount * 100) / 100,
        sensorTypes: allSensorTypes
    };
};