// CONFIGURATION CONSTANTS
export const ASSET_TYPES = [
    'Ball Mill', 'FAG Mill', 'SAG Mill', 'Pump', 'Cooling Pump', 'Slurry Pump', 
    'Fan', 'Ventilation Fan', 'Blower', 'Conveyor', 'Apron Feeder', 'Stacker', 
    'Reclaimer', 'Jaw Crusher', 'Cone Crusher', 'Compressor', 'Shredder', 
    'Centrifuge', 'Drum Furnace', 'Steel Conveyor', 'Other'
];

export const COMPONENT_TYPES = [
    'Motor', 'Coupling', 'Breaking Unit', 'Gearbox - Single Stage', 'Gearbox - Two stages', 
    'Gearbox - Three stages', 'Gearbox - Four stages', 'Pinion', 'Flywheel', 'Drive Pulley', 
    'Non Drive Pulley', 'Pump', 'Fan', 'Jack Shaft', 'Crusher', 'Drum', 
    'Compressor - Single Stage', 'Compressor - Two Stages', 'Shredder', 'Trunnion Bearing', 
    'Lubrication Pump', 'Hydraulic Pump', 'Belt', 'Crushing Unit / Rock Size', 'Other'
];

// Component groups that require user selection (mutually exclusive)
export const COMPONENT_GROUPS = {
    'Ball Mill': {
        'Gearbox': {
            options: ['Gearbox - Single Stage', 'Gearbox - Two stages', 'Gearbox - Three stages', 'Gearbox - Four stages'],
            required: true,
            defaultSelection: 'Gearbox - Single Stage' // Always defaults to Single Stage
        }
    },
    'FAG Mill': {
        'Gearbox': {
            options: ['Gearbox - Single Stage', 'Gearbox - Two stages', 'Gearbox - Three stages', 'Gearbox - Four stages'],
            required: true,
            defaultSelection: 'Gearbox - Single Stage'
        }
    },
    'SAG Mill': {
        'Gearbox': {
            options: ['Gearbox - Single Stage', 'Gearbox - Two stages', 'Gearbox - Three stages', 'Gearbox - Four stages'],
            required: true,
            defaultSelection: 'Gearbox - Single Stage'
        }
    },
    'Conveyor': {
        'Gearbox': {
            options: ['Gearbox - Single Stage', 'Gearbox - Two stages', 'Gearbox - Three stages', 'Gearbox - Four stages'],
            required: true,
            defaultSelection: 'Gearbox - Single Stage'
        }
    },
    'Apron Feeder': {
        'Gearbox': {
            options: ['Gearbox - Single Stage', 'Gearbox - Two stages', 'Gearbox - Three stages', 'Gearbox - Four stages'],
            required: true,
            defaultSelection: 'Gearbox - Single Stage'
        }
    },
    'Stacker': {
        'Gearbox': {
            options: ['Gearbox - Single Stage', 'Gearbox - Two stages', 'Gearbox - Three stages', 'Gearbox - Four stages'],
            required: true,
            defaultSelection: 'Gearbox - Single Stage'
        }
    },
    'Reclaimer': {
        'Gearbox': {
            options: ['Gearbox - Single Stage', 'Gearbox - Two stages', 'Gearbox - Three stages', 'Gearbox - Four stages'],
            required: true,
            defaultSelection: 'Gearbox - Single Stage'
        }
    },
    'Drum Furnace': {
        'Gearbox': {
            options: ['Gearbox - Single Stage', 'Gearbox - Two stages', 'Gearbox - Three stages', 'Gearbox - Four stages'],
            required: true,
            defaultSelection: 'Gearbox - Single Stage'
        }
    },
    'Steel Conveyor': {
        'Gearbox': {
            options: ['Gearbox - Single Stage', 'Gearbox - Two stages', 'Gearbox - Three stages', 'Gearbox - Four stages'],
            required: true,
            defaultSelection: 'Gearbox - Single Stage'
        }
    },
    'Compressor': {
        'Compressor Type': {
            options: ['Compressor - Single Stage', 'Compressor - Two Stages'],
            required: true,
            defaultSelection: 'Compressor - Single Stage'
        }
    }
};

// Default components for each asset type (excluding grouped components)
export const DEFAULT_COMPONENTS = {
    'Ball Mill': [
        'Motor', 'Coupling', 'Pinion', 'Trunnion Bearing', 
        'Lubrication Pump', 'Hydraulic Pump'
        // Gearbox types handled by component groups - auto-selected via COMPONENT_GROUPS
    ],
    'FAG Mill': [
        'Motor', 'Coupling', 'Pinion', 'Trunnion Bearing', 
        'Lubrication Pump', 'Hydraulic Pump'
        // Gearbox types handled by component groups
    ],
    'SAG Mill': [
        'Motor', 'Coupling', 'Pinion', 'Trunnion Bearing', 
        'Lubrication Pump', 'Hydraulic Pump'
        // Gearbox types handled by component groups
    ],
    'Pump': ['Motor', 'Coupling', 'Pump'],
    'Cooling Pump': ['Motor', 'Coupling', 'Pump'],
    'Slurry Pump': ['Motor', 'Coupling', 'Pump'],
    'Fan': ['Motor', 'Coupling', 'Fan'],
    'Ventilation Fan': ['Motor', 'Coupling', 'Fan'],
    'Blower': ['Motor', 'Coupling', 'Fan'],
    'Conveyor': [
        'Motor', 'Coupling', 'Breaking Unit', 'Flywheel', 'Drive Pulley', 
        'Non Drive Pulley', 'Belt'
        // Gearbox types handled by component groups
    ],
    'Apron Feeder': [
        'Motor', 'Coupling', 'Flywheel', 'Drive Pulley', 
        'Non Drive Pulley', 'Belt'
        // Gearbox types handled by component groups
    ],
    'Stacker': [
        'Motor', 'Coupling', 'Flywheel', 'Drive Pulley', 
        'Non Drive Pulley', 'Belt'
        // Gearbox types handled by component groups
    ],
    'Reclaimer': [
        'Motor', 'Coupling', 'Flywheel', 'Drive Pulley', 
        'Non Drive Pulley', 'Belt'
        // Gearbox types handled by component groups
    ],
    'Jaw Crusher': ['Crusher', 'Drum', 'Crushing Unit / Rock Size'],
    'Cone Crusher': ['Crusher', 'Drum', 'Crushing Unit / Rock Size'],
    'Compressor': [
        'Motor', 'Coupling'
        // Compressor types handled by component groups
    ],
    'Shredder': [
        'Motor', 'Coupling', 'Flywheel', 'Shredder', 'Trunnion Bearing', 
        'Crushing Unit / Rock Size'
    ],
    'Centrifuge': ['Motor', 'Coupling', 'Drum', 'Hydraulic Pump'],
    'Drum Furnace': [
        'Motor', 'Coupling', 'Pinion', 'Trunnion Bearing', 
        'Lubrication Pump', 'Hydraulic Pump'
        // Gearbox types handled by component groups
    ],
    'Steel Conveyor': [
        'Motor', 'Coupling', 'Flywheel', 'Drive Pulley', 
        'Non Drive Pulley', 'Belt'
        // Gearbox types handled by component groups
    ],
    'Other': []
};

// Helper function to get complete component list including grouped components
export const getCompleteComponentList = (assetType, groupSelections = {}) => {
    const baseComponents = DEFAULT_COMPONENTS[assetType] || [];
    const componentGroups = COMPONENT_GROUPS[assetType] || {};
    
    const groupedComponents = [];
    Object.entries(componentGroups).forEach(([groupName, groupConfig]) => {
        const selectedComponent = groupSelections[groupName] || groupConfig.defaultSelection;
        if (selectedComponent) {
            groupedComponents.push(selectedComponent);
        }
    });
    
    return [...baseComponents, ...groupedComponents];
};

// Helper function to validate component group selections
export const validateComponentGroups = (assetType, groupSelections = {}) => {
    const componentGroups = COMPONENT_GROUPS[assetType] || {};
    const missingRequired = [];
    
    Object.entries(componentGroups).forEach(([groupName, groupConfig]) => {
        if (groupConfig.required) {
            const hasSelection = groupSelections[groupName] || groupConfig.defaultSelection;
            if (!hasSelection) {
                missingRequired.push(groupName);
            }
        }
    });
    
    return {
        isValid: missingRequired.length === 0,
        missingRequired
    };
};

// UI Constants
export const MAX_WIDTHS = {
    SITE_DROPDOWN: '400px',
    BUTTON_GROUP: '400px',
    ASSET_TYPE_BUTTON: '300px',
    TEXT_INPUT: '300px',
    NUMBER_INPUT: '200px',
    CUSTOM_COMPONENT_INPUT: '250px'
};

// Steps in the workflow
export const STEPS = {
    SELECT_SITE: 'selectSite',
    CHOOSE_IMPORT_METHOD: 'chooseImportMethod',
    UPLOAD_EXCEL: 'uploadExcel',
    REVIEW_EXCEL_DATA: 'reviewExcelData',
    ENTER_NUM_ASSETS: 'enterNumAssets',
    CHOOSE_NAMING_METHOD: 'chooseNamingMethod',
    ENTER_ASSET_NAMES: 'enterAssetNames',
    ENTER_BASE_NAME: 'enterBaseName',
    ENTER_ASSET_NAME: 'enterAssetName',
    CONFIGURE_ASSETS: 'configureAssets',
    BULK_CONFIGURE_ASSETS: 'bulkConfigureAssets',
    REVIEW_SUMMARY: 'reviewSummary',
    SUCCESS: 'success'
};