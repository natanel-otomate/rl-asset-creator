// utils/bulkOperations.js
// Utility functions for bulk operations in Airtable

import { getSensorConfigForComponent, getAllSensorTypes } from './sensorConfig.js';
import { renumberSensorsSequentially, generateSequentialSensorId, getComponentHierarchyPosition } from './sensorNumbering.js';
import { getSubcomponentsForComponent } from './subcomponentConfig.js';



// Generate UUID v4 for BigQuery ID
export const generateBigQueryId = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
};

// Airtable's maximum batch size for bulk operations
const AIRTABLE_BATCH_SIZE = 50;

/**
 * Create records in batches to respect Airtable's limits
 * @param {Table} table - Airtable table object
 * @param {Array} records - Array of record data objects
 * @param {string} operationName - Name for logging purposes
 * @returns {Promise<Array>} Array of created record IDs
 */
export const createRecordsInBatches = async (table, records, operationName = 'records') => {
    console.log(`🚀 Creating ${records.length} ${operationName} in batches...`);
    
    const createdRecords = [];
    const totalBatches = Math.ceil(records.length / AIRTABLE_BATCH_SIZE);
    
    for (let i = 0; i < records.length; i += AIRTABLE_BATCH_SIZE) {
        const batch = records.slice(i, i + AIRTABLE_BATCH_SIZE);
        const batchNumber = Math.floor(i / AIRTABLE_BATCH_SIZE) + 1;
        
        console.log(`   📋 Creating ${operationName} batch ${batchNumber}/${totalBatches} (${batch.length} records)...`);
        
        try {
            const batchResults = await table.createRecordsAsync(batch);
            createdRecords.push(...batchResults);
            console.log(`   ✅ Batch ${batchNumber} completed successfully`);
        } catch (error) {
            console.error(`   ❌ Batch ${batchNumber} failed:`, error);
            throw new Error(`Failed to create ${operationName} batch ${batchNumber}: ${error.message}`);
        }
        
        // Add a small delay between batches to be respectful to Airtable's API
        if (i + AIRTABLE_BATCH_SIZE < records.length) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    }
    
    console.log(`✅ Successfully created ${createdRecords.length} ${operationName}`);
    return createdRecords;
};

/**
 * Update field options to include new choices
 * @param {Field} field - Airtable field object (must be singleSelect or multipleSelect)
 * @param {Array<string>} newChoices - Array of new choice names to add
 * @returns {Promise<void>}
 */
export const updateFieldOptionsIfNeeded = async (field, newChoices) => {
    if (!field || (field.type !== 'singleSelect' && field.type !== 'multipleSelect')) {
        throw new Error(`Field must be a singleSelect or multipleSelect field`);
    }
    
    const existingChoices = field.options.choices.map(choice => choice.name);
    const choicesToAdd = newChoices.filter(choice => !existingChoices.includes(choice));
    
    if (choicesToAdd.length > 0) {
        console.log(`🔄 Adding ${choicesToAdd.length} new choices to ${field.name}: ${choicesToAdd.join(', ')}`);
        
        const updatedChoices = [
            ...field.options.choices,
            ...choicesToAdd.map(name => ({ name }))
        ];
        
        await field.updateOptionsAsync({
            choices: updatedChoices
        });
        
        console.log(`✅ Field ${field.name} updated successfully`);
    } else {
        console.log(`ℹ️ No new choices to add to ${field.name}`);
    }
};

/**
 * Validate that all required fields exist in a table
 * @param {Table} table - Airtable table object
 * @param {Array<string>} requiredFields - Array of required field names
 * @throws {Error} If any required fields are missing
 */
export const validateRequiredFields = (table, requiredFields) => {
    const missingFields = requiredFields.filter(fieldName => 
        !table.getFieldByNameIfExists(fieldName)
    );
    
    if (missingFields.length > 0) {
        throw new Error(`Missing required fields in ${table.name} table: ${missingFields.join(', ')}`);
    }
};

/**
 * Validate field type
 * @param {Field} field - Airtable field object
 * @param {string} expectedType - Expected field type
 * @throws {Error} If field type doesn't match
 */
export const validateFieldType = (field, expectedType) => {
    if (field.type !== expectedType) {
        throw new Error(`${field.name} field must be a ${expectedType} field, but is ${field.type}`);
    }
};

/**
 * Check if table has permission to create records
 * @param {Table} table - Airtable table object
 * @throws {Error} If no permission to create records
 */
export const validateCreatePermission = (table) => {
    if (!table.hasPermissionToCreateRecord()) {
        throw new Error(`No permission to create records in ${table.name} table`);
    }
};

/**
 * Prepare asset records for bulk creation
 * @param {Array} assetsConfig - Array of asset configuration objects
 * @param {Record} selectedSite - Selected site record
 * @returns {Object} Object containing prepared records and metadata
 */
export const prepareAssetRecords = (assetsConfig, selectedSite) => {
    console.log(`📊 Preparing ${assetsConfig.length} asset records...`);
    
    const recordsToCreate = [];
    const metadata = [];
    
    for (let i = 0; i < assetsConfig.length; i++) {
        const asset = assetsConfig[i];
        const bigQueryId = generateBigQueryId();
        
        console.log(`   • Preparing asset ${i + 1}/${assetsConfig.length}: "${asset.name}"`);
        
        // Store metadata for later component creation
        metadata.push({
            index: i,
            name: asset.name,
            assetId: asset.assetId,
            type: asset.type,
            units: asset.units || 1,
            components: asset.components,
            bigQueryId: bigQueryId
        });
        
        // Prepare asset record with proper fields wrapper
        const recordData = {
            fields: {
                'Asset Name': asset.name,
                'Asset ID': asset.assetId,
                'Asset Type': { name: asset.type },
                'Site': [{ id: selectedSite.id }],
                'BigQuery ID': bigQueryId
            }
        };
        
        recordsToCreate.push(recordData);
    }
    
    console.log(`✅ Prepared ${recordsToCreate.length} asset records`);
    
    return {
        records: recordsToCreate,
        metadata: metadata
    };
};

/**
 * Prepare component records for bulk creation
 * @param {Array} assetsWithRecordIds - Array of assets with their record IDs
 * @returns {Object} Object containing prepared records and metadata
 */
export const prepareComponentRecords = (assetsWithRecordIds, componentsTable) => {
    console.log(`📊 Preparing component records for ${assetsWithRecordIds.length} assets...`);
    
    const recordsToCreate = [];
    const metadata = [];
    
    // Get the Unit field
    const unitField = componentsTable.getFieldByNameIfExists('Unit');
    
    for (let i = 0; i < assetsWithRecordIds.length; i++) {
        const asset = assetsWithRecordIds[i];
        const units = asset.units || 1; // Default to 1 if not specified
        
        console.log(`   • Processing asset ${i + 1}/${assetsWithRecordIds.length}: "${asset.name}" (${units} unit${units > 1 ? 's' : ''})`);
        
        // Get unique component types
        const uniqueComponents = [...new Set(asset.components || [])];
        
        // Components that should only be created once per asset (regardless of units)
        const singleInstanceComponents = ['Belt', 'Crushing Unit / Rock Size'];
        
        // For each component type, create {units} number of components
        uniqueComponents.forEach(componentType => {
            const isSingleInstance = singleInstanceComponents.includes(componentType);
            const componentCount = isSingleInstance ? 1 : units;
            
            for (let unitNum = 1; unitNum <= componentCount; unitNum++) {
                const componentBigQueryId = generateBigQueryId();
                
                // Build the Unit field value
                let unitValue = '';
                // Single instance components always have empty Unit field
                // Other components get unit value only if units > 1
                if (!isSingleInstance && units > 1) {
                    unitValue = `Drive ${unitNum}`;
                }
                // If units === 1 or isSingleInstance, unitValue remains empty as required
                
                // Generate Component Name - use simplified name for staged components
                let componentName = componentType;
                if (componentType.includes(' - ')) {
                    // For components like "Gearbox - Three stages", use just "Gearbox"
                    componentName = componentType.split(' - ')[0];
                }

                const componentRecord = {
                    fields: {
                        'Component Type': { name: componentType },
                        'Component Name': componentName, // ADD THIS LINE
                        'Asset': [{ id: asset.recordId }],
                        'BigQuery Dims ID': componentBigQueryId
                    }
                };
                
                // Only add Unit field if it exists and has a value
                // Single instance components will have empty Unit field (not added)
                if (unitField && unitValue) {
                    componentRecord.fields['Unit'] = unitValue;
                }
                
                recordsToCreate.push(componentRecord);
                
                metadata.push({
                    assetName: asset.name,
                    assetRecordId: asset.recordId,
                    componentType: componentType,
                    unit: unitValue || (isSingleInstance ? 'Single Instance' : 'Single Unit'), // For logging purposes
                    bigQueryId: componentBigQueryId
                });
            }
        });
    }
    
    console.log(`✅ Prepared ${recordsToCreate.length} component records (including multi-unit duplicates)`);
    
    return {
        recordsToCreate,
        metadata
    };
};


/**
 * Prepare subcomponent (Part) records for bulk creation
 * Creates one or more Parts for each component based on configuration
 * @param {Array} componentsWithRecordIds - Array of components with their record IDs
 * @returns {Object} Object containing prepared records and metadata
 */
export const prepareSubcomponentRecords = (componentsWithRecordIds) => {
    console.log(`🔧 Preparing subcomponent (Part) records...`);
    
    const recordsToCreate = [];
    const metadata = [];
    
    for (const component of componentsWithRecordIds) {
        const subcomponents = getSubcomponentsForComponent(component.componentType);
        
        console.log(`   • Component "${component.componentType}" → ${subcomponents.length} subcomponent(s)`);
        
        subcomponents.forEach((subcomponentName) => {
            const bigQueryId = generateBigQueryId();
            
            // Prepare record for creation with CORRECT field names
            recordsToCreate.push({
                fields: {
                    'Name': subcomponentName,
                    'BigQuery ID': bigQueryId,
                    'Components': [{ id: component.recordId }] // ✅ Correct format
                }
            });
            
            // Store metadata for sensor linking later
            metadata.push({
                name: subcomponentName,
                parentComponentType: component.componentType,
                parentComponentRecordId: component.recordId,
                parentAssetId: component.parentAssetId,
                bigQueryId: bigQueryId
            });
        });
    }
    
    console.log(`✅ Prepared ${recordsToCreate.length} subcomponent records`);
    
    return {
        recordsToCreate,
        metadata
    };
};

/**
 * Organize subcomponent creation results
 * @param {Array} subcomponentMetadata - Array of subcomponent metadata
 * @param {Array} createdSubcomponentRecords - Array of created subcomponent record IDs
 * @param {Array} componentsWithRecords - Array of components with their record IDs
 * @returns {Array} Array of components with their created subcomponents
 */
export const organizeSubcomponentResults = (subcomponentMetadata, createdSubcomponentRecords, componentsWithRecords) => {
    console.log(`📊 Organizing subcomponent results...`);
    
    // Map subcomponents with their record IDs
    const subcomponentsWithRecords = subcomponentMetadata.map((metadata, index) => ({
        ...metadata,
        recordId: createdSubcomponentRecords[index] || null
    }));
    
    // Group subcomponents by parent component
    const subcomponentsByComponent = {};
    subcomponentsWithRecords.forEach(subcomp => {
        if (!subcomponentsByComponent[subcomp.parentComponentRecordId]) {
            subcomponentsByComponent[subcomp.parentComponentRecordId] = [];
        }
        if (subcomp.recordId) {
            subcomponentsByComponent[subcomp.parentComponentRecordId].push(subcomp);
        }
    });
    
    // Add subcomponents to components
    const componentsWithSubcomponents = componentsWithRecords.map(component => ({
        ...component,
        createdSubcomponents: subcomponentsByComponent[component.recordId] || []
    }));
    
    console.log(`✅ Subcomponent results organized successfully`);
    return componentsWithSubcomponents;
};

/**
 * Prepare sensor records for bulk creation - LINKED TO SUBCOMPONENTS
 * @param {Array} componentsWithSubcomponents - Array of components with their subcomponents
 * @returns {Object} Object containing prepared records and metadata
 */
export const prepareSensorRecordsForSubcomponents = (componentsWithSubcomponents) => {
    console.log(`ðŸ"¡ Preparing sensor records linked to SUBCOMPONENTS with SEQUENTIAL NUMBERING...`);
    
    const recordsToCreate = [];
    const metadata = [];
    
    // Inline sensor configuration (same as before)
    const getSensorConfigForComponent = (componentType) => {
        const sensorConfig = {
            'Motor': [
                { name: '1V', type: 'Vibration' },
                { name: '1H', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2H', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Tachometer', type: 'Tachometer' },
                { name: 'Current', type: 'Current' }
            ],
            'Coupling': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Breaking Unit': [
                { name: '1V', type: 'Vibration' },
                { name: '1H', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2H', type: 'Vibration' }
            ],
            'Pump': [
                { name: '1V', type: 'Vibration' },
                { name: '1H', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2H', type: 'Vibration' },
                { name: '2A', type: 'Vibration' }
            ],
            'Gearbox - Single Stage': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Gearbox - Two stages': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Gearbox - Three stages': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Gearbox - Four stages': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Belt': [
                { name: 'Camera', type: 'Camera' }
            ],
            'Crushing Unit / Rock Size': [
                { name: 'Camera', type: 'Camera' }
            ]
        };
        
        return sensorConfig[componentType] || [
            { name: '1V', type: 'Vibration' },
            { name: '1H', type: 'Vibration' },
            { name: '2V', type: 'Vibration' },
            { name: '2H', type: 'Vibration' },
            { name: '2A', type: 'Vibration' }
        ];
    };
    
    // Components that should only be created once per asset (regardless of units)
    const singleInstanceComponents = ['Belt', 'Crushing Unit / Rock Size'];
    
    // Group components by asset and unit
    const componentsByAssetAndUnit = {};
    componentsWithSubcomponents.forEach(component => {
        const isSingleInstance = singleInstanceComponents.includes(component.componentType);
        // Single instance components are grouped separately with 'Single Instance' key
        // Other components are grouped by their unit
        const key = isSingleInstance 
            ? `${component.parentAssetId}_Single Instance`
            : `${component.parentAssetId}_${component.unit || 'Single Unit'}`;
        if (!componentsByAssetAndUnit[key]) {
            componentsByAssetAndUnit[key] = [];
        }
        componentsByAssetAndUnit[key].push(component);
    });
    
    // Process each asset+unit group separately with its own sensor counter
    Object.entries(componentsByAssetAndUnit).forEach(([assetUnitKey, components]) => {
        let sensorNumberForThisUnit = 1; // Reset counter for each asset+unit combination
        
        // Sort components by hierarchy order before processing
        const sortedComponents = [...components].sort((a, b) => {
            return getComponentHierarchyPosition(a.componentType) - getComponentHierarchyPosition(b.componentType);
        });
        
        console.log(`   ðŸ"Š Processing ${assetUnitKey} with ${sortedComponents.length} components (sorted by hierarchy)`);
        
        // Process each component and its subcomponents
        for (const component of sortedComponents) {
            const sensorConfigForComponent = getSensorConfigForComponent(component.componentType);
            
            // Group sensors by their original number prefix (1V, 1H are both "1")
            const numberGroups = new Map();
            const nonNumberedSensors = [];
            
            sensorConfigForComponent.forEach(sensorTemplate => {
                const isNumberedSensor = /^[0-9]/.test(sensorTemplate.name);
                if (isNumberedSensor) {
                    const originalNumber = sensorTemplate.name.match(/^([0-9]+)/)[1];
                    if (!numberGroups.has(originalNumber)) {
                        numberGroups.set(originalNumber, []);
                    }
                    numberGroups.get(originalNumber).push(sensorTemplate);
                } else {
                    nonNumberedSensors.push(sensorTemplate);
                }
            });
            
            // Sort the groups by their original number
            const sortedGroups = Array.from(numberGroups.entries()).sort((a, b) => 
                parseInt(a[0]) - parseInt(b[0])
            );
            
            // For each subcomponent in this component
            for (const subcomponent of component.createdSubcomponents || []) {
                console.log(`      â€¢ Processing subcomponent: "${subcomponent.name}" (${component.componentType})`);
                
                // Process numbered sensors grouped by their original number
                for (const [originalNumber, sensorTemplates] of sortedGroups) {
                    const currentSensorNumber = sensorNumberForThisUnit;
                    
                    // All sensors in this group get the same number, but keep their own suffix
                    for (const sensorTemplate of sensorTemplates) {
                        const suffix = sensorTemplate.name.substring(originalNumber.length);
                        const finalSensorName = `${currentSensorNumber}${suffix}`;
                        const bigQueryId = generateBigQueryId();
                        
                        // Prepare sensor record - LINKED TO SUBCOMPONENT with CORRECT field name
                        recordsToCreate.push({
                            fields: {
                                'Sensor Name': finalSensorName,
                                'Sensor Type': { name: sensorTemplate.type }, 
                                'BigQuery ID': bigQueryId,
                                'Part': [{ id: subcomponent.recordId }]  // âœ… Correct field name - links to Parts table
                            }
                        });
                        
                        metadata.push({
                            sensorName: finalSensorName,
                            sensorType: sensorTemplate.type,
                            parentSubcomponentId: subcomponent.recordId,
                            parentSubcomponentName: subcomponent.name,
                            parentComponentType: component.componentType,
                            bigQueryId: bigQueryId
                        });
                    }
                    
                    // Only increment counter after processing all sensors in this number group
                    sensorNumberForThisUnit++;
                }
                
                // Process non-numbered sensors (they keep their original name)
                for (const sensorTemplate of nonNumberedSensors) {
                    const finalSensorName = sensorTemplate.name;
                    const bigQueryId = generateBigQueryId();
                    
                    // Prepare sensor record - LINKED TO SUBCOMPONENT with CORRECT field name
                    recordsToCreate.push({
                        fields: {
                            'Sensor Name': finalSensorName,
                            'Sensor Type': { name: sensorTemplate.type }, 
                            'BigQuery ID': bigQueryId,
                            'Part': [{ id: subcomponent.recordId }]  // âœ… Correct field name - links to Parts table
                        }
                    });
                    
                    metadata.push({
                        sensorName: finalSensorName,
                        sensorType: sensorTemplate.type,
                        parentSubcomponentId: subcomponent.recordId,
                        parentSubcomponentName: subcomponent.name,
                        parentComponentType: component.componentType,
                        bigQueryId: bigQueryId
                    });
                }
            }
        }
        
        console.log(`   âœ… ${assetUnitKey}: Numbered sensors 1-${sensorNumberForThisUnit - 1}`);
    });
    
    console.log(`âœ… Prepared ${recordsToCreate.length} sensor records linked to subcomponents`);
    
    return {
        recordsToCreate,
        metadata
    };
};


/**
 * Map created components back to their parent assets
 * @param {Array} assetsWithRecordIds - Array of assets with record IDs
 * @param {Array} componentMetadata - Array of component metadata
 * @param {Array} createdComponentRecords - Array of created component record IDs
 * @returns {Array} Array of assets with their created components
 */
export const organizeCreationResults = (
    assetsWithRecordIds,
    componentRecordIds,
    componentMetadata,
    partRecordIds,
    partMetadata,
    sensorRecordIds,
    sensorMetadata
) => {
    console.log(`📋 Organizing creation results...`);
    
    // Map components by asset
    const componentsByAsset = {};
    componentRecordIds.forEach((recordId, index) => {
        const meta = componentMetadata[index];
        if (!componentsByAsset[meta.assetRecordId]) {
            componentsByAsset[meta.assetRecordId] = [];
        }
        componentsByAsset[meta.assetRecordId].push({
            recordId,
            type: meta.componentType,
            unit: meta.unit, // NEW: Include unit info
            bigQueryId: meta.bigQueryId,
            parts: [], // Will be populated below
            sensors: [] // Will be populated below
        });
    });
    
    // Map parts by component
    const partsByComponent = {};
    partRecordIds.forEach((recordId, index) => {
        const meta = partMetadata[index];
        if (!partsByComponent[meta.componentRecordId]) {
            partsByComponent[meta.componentRecordId] = [];
        }
        partsByComponent[meta.componentRecordId].push({
            recordId,
            type: meta.partType,
            bigQueryId: meta.bigQueryId
        });
    });

    // Map sensors by PART (subcomponent) - sensors are linked to parts, not components
    const sensorsByPart = {};
    sensorRecordIds.forEach((recordId, index) => {
        const meta = sensorMetadata[index];
        if (!sensorsByPart[meta.parentSubcomponentId]) {
            sensorsByPart[meta.parentSubcomponentId] = [];
        }
        sensorsByPart[meta.parentSubcomponentId].push({
            recordId,
            name: meta.sensorName,
            type: meta.sensorType,
            bigQueryId: meta.bigQueryId
        });
    });

    // Attach parts to components, and sensors to parts
    Object.values(componentsByAsset).forEach(components => {
        components.forEach(component => {
            const parts = partsByComponent[component.recordId] || [];
            // Attach sensors to each part
            component.parts = parts.map(part => ({
                ...part,
                sensors: sensorsByPart[part.recordId] || []
            }));
            // Keep the component-level sensors array empty since sensors are now on parts
            component.sensors = [];
        });
    });
    
    // Build final results structure
    const finalResults = assetsWithRecordIds.map(asset => ({
        ...asset,
        createdComponents: componentsByAsset[asset.recordId] || []
    }));
    
    console.log(`✅ Results organized successfully`);
    return finalResults;
};



/**
 * Extract unique component types from assets configuration
 * @param {Array} assetsWithRecordIds - Array of assets with record IDs
 * @returns {Array<string>} Array of unique component types
 */
export const extractUniqueComponentTypes = (assetsWithRecordIds) => {
    const componentTypes = new Set();
    assetsWithRecordIds.forEach(asset => {
        asset.components.forEach(comp => componentTypes.add(comp));
    });
    return Array.from(componentTypes);
};


/**
 * Extract unique sensor types from components configuration for field options
 * @param {Array} componentsWithRecordIds - Array of components with record IDs  
 * @returns {Array<string>} Array of unique sensor types
 */
export const extractUniqueSensorTypes = (componentsWithRecordIds) => {
    const sensorTypes = new Set();
    
    // Same inline config as above (to avoid import issues)
    const getSensorConfigForComponent = (componentType) => {
        const sensorConfig = {
            'Motor': [
                { name: '1V', type: 'Vibration' },
                { name: '1H', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2H', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Tachometer', type: 'Tachometer' },
                { name: 'Current', type: 'Current' }
            ],
            'Coupling': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Breaking Unit': [
                { name: '1V', type: 'Vibration' },
                { name: '1H', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2H', type: 'Vibration' }
            ],
            'Pump': [
                { name: '1V', type: 'Vibration' },
                { name: '1H', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2H', type: 'Vibration' },
                { name: '2A', type: 'Vibration' }
            ],
            'Gearbox - Single Stage': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Gearbox - Two stages': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Gearbox - Three stages': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Gearbox - Four stages': [
                { name: '1V', type: 'Vibration' },
                { name: '2V', type: 'Vibration' },
                { name: '2A', type: 'Vibration' },
                { name: 'Oil Condition + Temperature', type: 'Oil Condition + Temperature' }
            ],
            'Belt': [
                { name: 'Camera', type: 'Camera' }
            ],
            'Crushing Unit / Rock Size': [
                { name: 'Camera', type: 'Camera' }
            ]
        };
        
        return sensorConfig[componentType] || [
            { name: '1V', type: 'Vibration' },
            { name: '1H', type: 'Vibration' },
            { name: '2V', type: 'Vibration' },
            { name: '2H', type: 'Vibration' },
            { name: '2A', type: 'Vibration' }
        ];
    };
    
    for (const component of componentsWithRecordIds) {
        const sensorConfig = getSensorConfigForComponent(component.componentType);
        sensorConfig.forEach(sensor => {
            sensorTypes.add(sensor.type);
        });
    }
    
    return Array.from(sensorTypes);
};

/**
 * Add new sensor types to the Sensor Type field if they don't exist
 * @param {Field} field - The Sensor Type field
 * @param {Array<string>} newSensorTypes - Array of sensor type names to add
 */
export const addNewSensorTypes = async (field, newSensorTypes) => {
    const existingChoices = field.options.choices.map(choice => choice.name);
    const choicesToAdd = newSensorTypes.filter(type => !existingChoices.includes(type));
    
    if (choicesToAdd.length > 0) {
        console.log(`➕ Adding ${choicesToAdd.length} new sensor types: ${choicesToAdd.join(', ')}`);
        
        const updatedChoices = [
            ...field.options.choices,
            ...choicesToAdd.map(name => ({ name }))
        ];
        
        await field.updateOptionsAsync({
            choices: updatedChoices
        });
        
        console.log(`✅ Sensor Type field updated successfully`);
    } else {
        console.log(`ℹ️ No new sensor types to add`);
    }
};


