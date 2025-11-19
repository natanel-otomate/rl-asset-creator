import React, { useState, useEffect } from 'react';

import {
    initializeBlock,
    useBase,
    useRecords,
    useViewport,
    Box,
    Button,
    FormField,
    Input,
    Text,
    Heading
} from '@airtable/blocks/ui';

// Debug: Check if XLSX is available
console.log('XLSX available?', typeof window.XLSX !== 'undefined');
console.log('window.XLSX:', window.XLSX);

// Import our custom modules
import { useAssetCreator } from './hooks/useAssetCreator.js';
import { SiteSelector } from './components/SiteSelector.js';
import { FileUploader } from './components/FileUploader.js';
import { BulkAssetConfigurator } from './components/BulkAssetConfigurator.js';
// Note: Summary component will be created separately
import { STEPS, ASSET_TYPES, COMPONENT_TYPES, getCompleteComponentList, validateComponentGroups, MAX_WIDTHS } from './utils/constants.js';
import { 
    validateSiteSelection,
    validateNumAssets,
    validateNamingMethod,
    validateAssetNames,
    validateBaseName,
    validateSingleAssetName,
    validateAssetType,
    validateComponents,
    getSiteDisplayName
} from './utils/validation.js';

// Import bulk operations utilities
import {
    prepareAssetRecords,
    prepareComponentRecords,
    prepareSubcomponentRecords,
    organizeSubcomponentResults,
    prepareSensorRecordsForSubcomponents,
    getAllSensorTypes,
    addNewSensorTypes,
    validateRequiredFields,
    validateFieldType,
    validateCreatePermission,
    organizeCreationResults,
    createRecordsInBatches
} from './utils/bulkOperations.js';

import { renumberSensorsSequentially, isNumberedSensor, getSensorSuffix, getComponentHierarchyPosition } from './utils/sensorNumbering.js';
import { getTotalSubcomponentCount, getSubcomponentBreakdown, getSubcomponentsForComponent } from './utils/subcomponentConfig.js';


function AssetCreatorExtension() {
    const base = useBase();
    const sitesTable = base.getTableByNameIfExists('Sites');
    const siteRecords = useRecords(sitesTable || base.tables[0]);
    
    // Use Airtable's viewport hook to detect fullscreen mode
    const viewport = useViewport();
    const isFullscreen = viewport.isFullscreen;
    
    // Use our custom hook for state management (MUST be called before any conditional returns)
    const {
        // State
        selectedSite,
        showSiteDropdown,
        numAssets,
        namingMethod,
        assetNames,
        baseName,
        currentAssetIndex,
        assetsConfig,
        currentAssetType,
        customAssetType,
        selectedComponents,
        componentGroups, // Add component groups to state
        customComponents,
        newCustomComponent,
        step,
        importMethod,
        uploadedFile,
        parsedData,
        isLoading,
        error,
        parseError,
        creationResults, 

        // Header selection state
        headerSelectionRequired,
        availableHeaders,
        selectedMachineHeader,
        selectedQtyHeader,

        // Setters
        setSelectedSite,
        setShowSiteDropdown,
        setNumAssets,
        setNamingMethod,
        setAssetNames,
        setBaseName,
        setCurrentAssetIndex,
        setAssetsConfig,
        setCustomAssetType,
        setNewCustomComponent,
        setStep,
        setImportMethod,
        setUploadedFile,
        setParsedData,
        setIsLoading,
        setError,
        setParseError,
        setCreationResults, 
        setSelectedMachineHeader,
        setSelectedQtyHeader,

        // Actions
        setAssetTypeWithDefaults,
        toggleComponent,
        updateComponentGroups, // Add component groups updater
        addCustomComponent,
        handleFileParsed,
        handleHeaderSelectionComplete,
        resetHeaderSelection,
        resetForm,
        generateAssetId
    } = useAssetCreator();

    // Handler for "Use This Data" button
    const handleUseImportedData = () => {
        if (!parsedData || parsedData.length === 0) {
            setError('No data to import');
            return;
        }

        // Convert parsed assets to assetsConfig format
        const configs = parsedData.map(asset => ({
            name: asset.assetName,
            assetId: generateAssetId(asset.assetName),
            type: '', // Will be configured in bulk config step
            units: 1,
            components: [],
            componentQuantities: []
        }));

        setAssetsConfig(configs);
        setNumAssets(parsedData.length.toString());
        setStep(STEPS.BULK_CONFIGURE_ASSETS);
    };

    // If not fullscreen, show the fullscreen requirement message
    if (!isFullscreen) {
        return (
            <Box 
                height="100vh" 
                width="100%" 
                display="flex" 
                flexDirection="column" 
                justifyContent="center" 
                alignItems="center" 
                padding={4}
                textAlign="center"
            >
                <Box marginBottom={4}>
                    <Text fontSize="48px">🖥️</Text>
                </Box>
                <Heading size="large" marginBottom={3}>
                    Fullscreen Mode Required
                </Heading>
                <Text fontSize="large" marginBottom={2}>
                    This Asset Creator extension requires fullscreen mode for the best experience.
                </Text>
                <Text textColor="gray" marginBottom={4}>
                    Please expand the extension to fullscreen to continue.
                </Text>
                <Box backgroundColor="lightGray1" padding={3} borderRadius="8px" maxWidth="400px">
                    <Text fontSize="small"><strong>How to enable fullscreen:</strong></Text>
                    <Box display="flex" alignItems="center" marginTop={1}>
                        <Text fontSize="small">• Click the fullscreen icon (</Text>
                        <Box display="inline-flex" alignItems="center" marginX={1}>
                            <img 
                                src="https://cdn-icons-png.flaticon.com/512/2990/2990027.png" 
                                alt="fullscreen icon" 
                                width="16" 
                                height="16" 
                                style={{display: 'inline-block'}}
                            />
                        </Box>
                        <Text fontSize="small">) in the extension header</Text>
                    </Box>
                </Box>
            </Box>
        );
    }

    // Navigation handlers
    const handleSiteSelect = () => {
        const validationError = validateSiteSelection(selectedSite);
        if (validationError) {
            setError(validationError);
            return;
        }
        setStep(STEPS.CHOOSE_IMPORT_METHOD);
    };

    const handleImportMethodNext = () => {
        if (importMethod === 'manual') {
            setStep(STEPS.ENTER_NUM_ASSETS);
        } else {
            setStep(STEPS.UPLOAD_EXCEL);
        }
    };

    const handleNumAssetsNext = () => {
        const validationError = validateNumAssets(numAssets);
        if (validationError) {
            setError(validationError);
            return;
        }
        
        const num = parseInt(numAssets);
        if (num === 1) {
            // For single asset, set empty name and go directly to bulk configurator
            setAssetNames(['']);
            setStep(STEPS.BULK_CONFIGURE_ASSETS);
        } else {
            setStep(STEPS.CHOOSE_NAMING_METHOD);
        }
    };

    const handleNamingMethodNext = () => {
        const validationError = validateNamingMethod(namingMethod);
        if (validationError) {
            setError(validationError);
            return;
        }
        
        if (namingMethod === 'unique') {
            // For unique names, go directly to table with empty names
            const num = parseInt(numAssets);
            setAssetNames(Array(num).fill(''));
            setStep(STEPS.BULK_CONFIGURE_ASSETS);
        } else {
            // For auto-numbering, collect the base name first
            setStep(STEPS.ENTER_BASE_NAME);
        }
    };

    const handleAssetNamesNext = () => {
        const validationError = validateAssetNames(assetNames);
        if (validationError) {
            setError(validationError);
            return;
        }
        
        // Go directly to bulk configure for unified table experience
        setStep(STEPS.BULK_CONFIGURE_ASSETS);
    };

    const handleBaseNameNext = () => {
        const validationError = validateBaseName(baseName);
        if (validationError) {
            setError(validationError);
            return;
        }
        
        // Go directly to bulk configure for unified table experience
        setStep(STEPS.BULK_CONFIGURE_ASSETS);
    };

    const handleSingleAssetNameNext = () => {
        const validationError = validateSingleAssetName(assetNames[0]);
        if (validationError) {
            setError(validationError);
            return;
        }
        
        // Go directly to bulk configure for unified table experience
        setStep(STEPS.BULK_CONFIGURE_ASSETS);
    };

    const handleAssetTypeNext = () => {
        const validationError = validateAssetType(currentAssetType, customAssetType);
        if (validationError) {
            setError(validationError);
            return;
        }
        
        setStep(STEPS.SELECT_COMPONENTS);
    };

    const handleComponentsNext = () => {
        const validationError = validateComponents(selectedComponents);
        if (validationError) {
            setError(validationError);
            return;
        }
        
        // Validate component groups
        const finalAssetType = currentAssetType === 'Other' ? customAssetType : currentAssetType;
        const groupValidation = validateComponentGroups(finalAssetType, componentGroups);
        
        if (!groupValidation.isValid) {
            setError(`Please configure required component groups: ${groupValidation.missingRequired.join(', ')}`);
            return;
        }
        
        // Store current asset configuration with complete component list
        const completeComponentList = getCompleteComponentList(finalAssetType, componentGroups);
        const newAssetConfig = {
            name: assetNames[currentAssetIndex],
            assetId: generateAssetId(assetNames[currentAssetIndex]),
            type: finalAssetType,
            components: [...completeComponentList, ...selectedComponents.filter(c => !completeComponentList.includes(c))]
        };
        
        const updatedConfigs = [...assetsConfig];
        updatedConfigs[currentAssetIndex] = newAssetConfig;
        setAssetsConfig(updatedConfigs);
        
        // Move to next asset or summary
        if (currentAssetIndex < parseInt(numAssets) - 1) {
            // Move to next asset
            setCurrentAssetIndex(currentAssetIndex + 1);
            setAssetTypeWithDefaults('');
            setCustomAssetType('');
            setStep(STEPS.CONFIGURE_ASSETS);
        } else {
            // All assets configured, go to summary
            setStep(STEPS.REVIEW_SUMMARY);
        }
    };

    const handleBulkConfigurationComplete = (finalConfigs) => {
        // Store the final asset configurations
        setAssetsConfig(finalConfigs);
        
        // Move to the review summary step
        setStep(STEPS.REVIEW_SUMMARY);
    };

    // OPTIMIZED BULK ASSET CREATION FUNCTION
const handleCreateAssets = async () => {
    setIsLoading(true);
    setError('');
    
    try {
        console.log('🚀 CREATING ASSETS, COMPONENTS, SUBCOMPONENTS (PARTS), AND SENSORS IN BULK...');
        const startTime = Date.now();
        
        // ============================================
        // STEP 1: Get all required tables
        // ============================================
        const assetsTable = base.getTableByNameIfExists('Assets');
        const componentsTable = base.getTableByNameIfExists('Components');
        const partsTable = base.getTableByNameIfExists('Parts'); // NEW TABLE
        const sensorsTable = base.getTableByNameIfExists('Sensors Mapping');
        
        if (!assetsTable) {
            throw new Error('Assets table not found. Please create a table named "Assets".');
        }
        if (!componentsTable) {
            throw new Error('Components table not found. Please create a table named "Components".');
        }
        if (!partsTable) {
            throw new Error('Parts table not found. Please create a table named "Parts".');
        }
        if (!sensorsTable) {
            throw new Error('Sensors Mapping table not found. Please create a table named "Sensors Mapping".');
        }
        
        // ============================================
        // STEP 2: Validate all table schemas
        // ============================================
        console.log('📋 Validating table schemas...');
        
        // Validate Assets table
        validateRequiredFields(assetsTable, ['Asset Name', 'Asset ID', 'Asset Type', 'Site', 'BigQuery ID']);
        validateCreatePermission(assetsTable);
        
        // Validate Components table
        validateRequiredFields(componentsTable, ['Component Type', 'Asset', 'BigQuery Dims ID']);
        validateCreatePermission(componentsTable);
        
        // Validate Parts table (NEW)
        validateRequiredFields(partsTable, ['Name', 'Components', 'BigQuery ID']);
        validateCreatePermission(partsTable);
        
        // Validate Sensors table - now links to Parts instead of Components
        validateRequiredFields(sensorsTable, ['Sensor Name', 'Sensor Type', 'Part', 'BigQuery ID']);
        validateCreatePermission(sensorsTable);
        
        console.log('✅ All tables validated');
        
        // ============================================
        // STEP 3: Prepare and Create Assets
        // ============================================
        
        console.log('🔍 DEBUG: Calling prepareAssetRecords...');
        const assetPreparation = prepareAssetRecords(assetsConfig, selectedSite);
        console.log('🔍 DEBUG assetPreparation:', assetPreparation);
        console.log('🔍 DEBUG assetPreparation.records:', assetPreparation?.records);
        console.log('🔍 DEBUG assetPreparation.recordsToCreate:', assetPreparation?.recordsToCreate);
        
        // The function returns { records, metadata } not { recordsToCreate, metadata }
        const assetRecords = assetPreparation.records;
        const assetMetadata = assetPreparation.metadata;
        
        console.log('🔍 DEBUG assetRecords:', assetRecords);
        console.log('🔍 DEBUG assetRecords.length:', assetRecords?.length);

        console.log(`📝 Creating ${assetRecords.length} assets...`);
        const createdAssetRecordIds = await assetsTable.createRecordsAsync(assetRecords);
        console.log(`✅ Created ${createdAssetRecordIds.length} assets`);
        // Add record IDs to asset metadata
        const assetsWithRecordIds = assetMetadata.map((metadata, index) => ({
            ...metadata,
            recordId: createdAssetRecordIds[index]
        }));
        
        // ============================================
        // Prepare and create component records (with multi-unit support)
        // ============================================
        console.log('\n📦 STEP 3: Creating components (with multi-unit support)...');

        const {
            recordsToCreate: componentRecords,
            metadata: componentMetadata
        } = prepareComponentRecords(assetsWithRecordIds, componentsTable);

        console.log(`📊 Component Summary:`);
        console.log(`   • Total components to create: ${componentRecords.length}`);

        // Log multi-unit assets
        const multiUnitAssets = assetsWithRecordIds.filter(a => (a.units || 1) > 1);
        if (multiUnitAssets.length > 0) {
            console.log(`   • Assets with multiple units: ${multiUnitAssets.length}`);
            multiUnitAssets.forEach(asset => {
                console.log(`     - ${asset.name}: ${asset.units} units`);
            });
        }

        const componentRecordIds = await createRecordsInBatches(
            componentsTable,
            componentRecords,
            'components'
        );

        console.log(`✅ Created ${componentRecordIds.length} component records`);

        const componentsWithRecordIds = componentMetadata.map((metadata, index) => ({
            ...metadata,
            recordId: componentRecordIds[index],
            componentType: metadata.componentType,
            parentAssetId: metadata.assetRecordId
        }));
        
        // ============================================
        // STEP 5: Prepare and Create Subcomponents (Parts)
        // ============================================
        const subcomponentPreparation = prepareSubcomponentRecords(componentsWithRecordIds);
        const subcomponentRecords = subcomponentPreparation.recordsToCreate;
        const subcomponentMetadata = subcomponentPreparation.metadata;
        
        console.log(`📝 Creating ${subcomponentRecords.length} subcomponents (Parts)...`);
        const createdSubcomponentRecordIds = await createRecordsInBatches(
            partsTable,
            subcomponentRecords,
            'subcomponents (Parts)'
        );
        console.log(`✅ Created ${createdSubcomponentRecordIds.length} subcomponents (Parts)`);
        
        // Organize components with their subcomponents
        const componentsWithSubcomponents = organizeSubcomponentResults(
            subcomponentMetadata, 
            createdSubcomponentRecordIds, 
            componentsWithRecordIds
        );
        
        // ============================================
        // STEP 6: Prepare and Create Sensors (linked to Subcomponents)
        // ============================================
        const sensorPreparation = prepareSensorRecordsForSubcomponents(componentsWithSubcomponents);
        
        // Safety check
        if (!sensorPreparation || !sensorPreparation.recordsToCreate) {
            throw new Error('Failed to prepare sensor records');
        }
        
        const sensorRecords = sensorPreparation.recordsToCreate;
        const sensorMetadata = sensorPreparation.metadata;
        
        console.log(`📝 Prepared ${sensorRecords.length} sensor records`);
        
        // Update Sensor Type field choices if needed
        const sensorTypeField = sensorsTable.getFieldByNameIfExists('Sensor Type');
        if (sensorTypeField && sensorTypeField.type === 'singleSelect') {
            const allSensorTypes = [...new Set(sensorMetadata.map(s => s.sensorType))];
            await addNewSensorTypes(sensorTypeField, allSensorTypes);
        }
        
        console.log(`📝 Creating ${sensorRecords.length} sensors...`);
        const createdSensorRecordIds = await createRecordsInBatches(
            sensorsTable,
            sensorRecords,
            'sensors'
        );
        console.log(`✅ Created ${createdSensorRecordIds.length} sensors`);


        // ============================================
        // STEP 7: Organize final results
        // ============================================
        const sensorsWithRecordIds = sensorMetadata.map((metadata, index) => ({
            ...metadata,
            recordId: createdSensorRecordIds[index]
        }));
        
        // Group sensors by subcomponent
        const sensorsBySubcomponent = {};
        sensorsWithRecordIds.forEach(sensor => {
            if (!sensorsBySubcomponent[sensor.parentSubcomponentId]) {
                sensorsBySubcomponent[sensor.parentSubcomponentId] = [];
            }
            sensorsBySubcomponent[sensor.parentSubcomponentId].push(sensor);
        });
        
        // Add sensors to subcomponents
        const finalComponentsWithData = componentsWithSubcomponents.map(component => ({
            ...component,
            createdSubcomponents: component.createdSubcomponents.map(subcomp => ({
                ...subcomp,
                createdSensors: sensorsBySubcomponent[subcomp.recordId] || []
            }))
        }));
        
        // Organize by assets
        const finalResults = organizeCreationResults(
            assetsWithRecordIds, 
            componentRecordIds,  // ✅ Changed from createdComponentRecordIds
            componentMetadata, 
            createdSubcomponentRecordIds,  // These should be the part record IDs
            subcomponentMetadata,
            createdSensorRecordIds,
            sensorMetadata
        );
        
        // Add full subcomponent and sensor data to components
        const enrichedResults = finalResults.map(asset => ({
            ...asset,
            createdComponents: asset.createdComponents.map(comp => {
                const fullComponent = finalComponentsWithData.find(c => c.recordId === comp.recordId);
                return {
                    ...comp,
                    createdSubcomponents: fullComponent?.createdSubcomponents || []
                };
            })
        }));
        
        // ============================================
        // STEP 8: Display success message
        // ============================================
        const endTime = Date.now();
        const duration = ((endTime - startTime) / 1000).toFixed(2);
        
        console.log(`🎉 CREATION COMPLETE in ${duration} seconds`);
        console.log(`   📦 Assets: ${createdAssetRecordIds.length}`);
        console.log(`   🔧 Components: ${componentRecordIds.length}`);
        console.log(`   ⚙️  Subcomponents (Parts): ${createdSubcomponentRecordIds.length}`);
        console.log(`   📡 Sensors: ${createdSensorRecordIds.length}`);
        
        setCreationResults(enrichedResults);
        setStep(STEPS.SUCCESS);
        
    } catch (err) {
        console.error('❌ Error during creation:', err);
        setError(`Creation failed: ${err.message}`);
    } finally {
        setIsLoading(false);
    }
};

    // Render functions for each step
    const renderImportMethod = () => {
        return (
            <Box height="100%">
                <Heading size="large">📊 Import Method</Heading>
                <Text>Site: <strong>{getSiteDisplayName(selectedSite)}</strong></Text>
                <FormField label="How would you like to create assets?">
                    <Box marginTop={2}>
                        <Box marginBottom={2}>
                            <Button
                                variant={importMethod === 'manual' ? "primary" : "default"}
                                onClick={() => setImportMethod('manual')}
                                backgroundColor={importMethod === 'manual' ? "#7c3aed" : undefined}
                                maxWidth={MAX_WIDTHS.BUTTON_GROUP}
                            >
                                📝 Manual Entry (step-by-step form)
                            </Button>
                        </Box>
                        <Box>
                            <Button
                                variant={importMethod === 'excel' ? "primary" : "default"}
                                onClick={() => setImportMethod('excel')}
                                backgroundColor={importMethod === 'excel' ? "#7c3aed" : undefined}
                                maxWidth={MAX_WIDTHS.BUTTON_GROUP}
                            >
                                📊 File Import (upload CSV/Excel)
                            </Button>
                        </Box>
                    </Box>
                </FormField>
                {error && <Text textColor="red">{error}</Text>}
                <Box display="flex" marginTop={3}>
                    <Button onClick={() => setStep(STEPS.SELECT_SITE)} marginRight={2}>Back</Button>
                    <Button backgroundColor="#7c3aed" textColor="white" onClick={handleImportMethodNext}>Next</Button>
                </Box>
            </Box>
        );
    };

    const renderExcelDataReview = () => {
        return (
            <Box height="100%" display="flex" flexDirection="column">
                <Heading size="large">📋 Review Import Data</Heading>
                <Text>File: <strong>{uploadedFile?.name}</strong></Text>
                <Text>Found <strong>{parsedData.length}</strong> assets</Text>
                
                <Box backgroundColor="lightGray1" padding={3} marginTop={3} flex="1" overflow="auto">
                    {parsedData.map((item, index) => (
                        <Box key={index} marginBottom={2} paddingBottom={2} borderBottom="1px solid #ddd">
                            <Text><strong>{index + 1}. {item.assetName}</strong></Text>
                            <Text marginLeft={2} fontSize="small" textColor="gray">
                                Asset ID: {generateAssetId(item.assetName)}
                            </Text>
                            {item.sourceRow && <Text marginLeft={2} fontSize="small">Source Row: {item.sourceRow}</Text>}
                        </Box>
                    ))}
                </Box>
                
                {error && <Text textColor="red">{error}</Text>}
                <Box display="flex" marginTop={3} marginBottom={4}>
                    <Button onClick={() => setStep(STEPS.UPLOAD_EXCEL)} marginRight={2}>Back</Button>
                    <Button backgroundColor="#7c3aed" textColor="white" onClick={handleUseImportedData}>Use This Data</Button>                
                </Box>
            </Box>
        );
    };

    const renderNumAssets = () => {
        return (
            <Box>
                <Heading size="large">📊 Asset Configuration</Heading>
                <Text>Site: <strong>{getSiteDisplayName(selectedSite)}</strong></Text>
                <FormField label="🔢 Number of Assets to Create">
                    <Input
                        value={numAssets}
                        onChange={e => setNumAssets(e.target.value)}
                        type="number"
                        placeholder="Enter number (e.g., 1, 5, 10)"
                        maxWidth={MAX_WIDTHS.NUMBER_INPUT}
                    />
                </FormField>
                {error && <Text textColor="red">{error}</Text>}
                <Box display="flex" marginTop={3}>
                    <Button onClick={() => setStep(STEPS.CHOOSE_IMPORT_METHOD)} marginRight={2}>Back</Button>
                    <Button backgroundColor="#7c3aed" textColor="white" onClick={handleNumAssetsNext}>Next</Button>
                </Box>
            </Box>
        );
    };

    const renderNamingMethod = () => {
        return (
            <Box>
                <Heading size="large">🏷️ Naming Method</Heading>
                <Text>Creating <strong>{numAssets}</strong> assets</Text>
                <FormField label="Choose naming method:">
                    <Box marginTop={2}>
                        <Box marginBottom={2}>
                            <Button
                                variant={namingMethod === 'unique' ? "primary" : "default"}
                                backgroundColor={namingMethod === 'unique' ? "#7c3aed" : undefined}
                                onClick={() => setNamingMethod('unique')}
                                maxWidth={MAX_WIDTHS.BUTTON_GROUP}
                            >
                                📝 Unique Names (manual entry for each)
                            </Button>
                        </Box>
                        <Box>
                            <Button
                                variant={namingMethod === 'auto' ? "primary" : "default"}
                                backgroundColor={namingMethod === 'auto' ? "#7c3aed" : undefined}
                                onClick={() => setNamingMethod('auto')}
                                maxWidth={MAX_WIDTHS.BUTTON_GROUP}
                            >
                                🔢 Auto-Numbering (base name + sequence)
                            </Button>
                        </Box>
                    </Box>
                </FormField>
                {error && <Text textColor="red">{error}</Text>}
                <Box display="flex" marginTop={3}>
                    <Button onClick={() => setStep(STEPS.ENTER_NUM_ASSETS)} marginRight={2}>Back</Button>
                    <Button backgroundColor="#7c3aed" textColor="white" onClick={handleNamingMethodNext}>Next</Button>
                </Box>
            </Box>
        );
    };

    const renderAssetNames = () => {
        return (
            <Box>
                <Heading size="large">📝 Asset Names</Heading>
                <Text>Enter unique name for each asset (you can edit these in the next step):</Text>
                {Array.from({length: parseInt(numAssets)}, (_, i) => (
                    <FormField key={i} label={`Asset ${i + 1} Name:`}>
                        <Input
                            value={assetNames[i] || ''}
                            onChange={e => {
                                const updated = [...assetNames];
                                updated[i] = e.target.value;
                                setAssetNames(updated);
                            }}
                            placeholder={`Enter name for asset ${i + 1}`}
                            maxWidth={MAX_WIDTHS.TEXT_INPUT}
                        />
                        {assetNames[i] && (
                            <Text fontSize="small" textColor="gray" marginTop={1}>
                                Asset ID will be: {generateAssetId(assetNames[i])}
                            </Text>
                        )}
                    </FormField>
                ))}
                {error && <Text textColor="red">{error}</Text>}
                <Box display="flex" marginTop={3}>
                    <Button onClick={() => setStep(STEPS.CHOOSE_NAMING_METHOD)} marginRight={2}>Back</Button>
                    <Button backgroundColor="#7c3aed" textColor="white" onClick={handleAssetNamesNext}>Continue to Configuration Table</Button>
                </Box>
            </Box>
        );
    };

    const renderBaseName = () => {
        return (
            <Box>
                <Heading size="large">📝 Base Name</Heading>
                <FormField label="Enter base name (e.g., ASSET-00):">
                    <Input
                        value={baseName}
                        onChange={e => setBaseName(e.target.value)}
                        placeholder="ASSET-00"
                        maxWidth={MAX_WIDTHS.TEXT_INPUT}
                    />
                </FormField>
                {baseName && (
                    <Box marginTop={2}>
                        <Text><strong>Preview:</strong></Text>
                        {Array.from({length: Math.min(parseInt(numAssets), 3)}, (_, i) => {
                            const paddedNumber = (i + 1).toString().padStart(2, '0');
                            const name = baseName.includes('00') 
                                ? baseName.replace(/\d+/, paddedNumber)
                                : `${baseName}-${paddedNumber}`;
                            const assetId = generateAssetId(name);
                            return (
                                <Box key={i}>
                                    <Text>• {name}</Text>
                                    <Text fontSize="small" textColor="gray" marginLeft={2}>
                                        Asset ID: {assetId}
                                    </Text>
                                </Box>
                            );
                        })}
                        {parseInt(numAssets) > 3 && <Text>... and {parseInt(numAssets) - 3} more</Text>}
                    </Box>
                )}
                {error && <Text textColor="red">{error}</Text>}
                <Box display="flex" marginTop={3}>
                    <Button onClick={() => setStep(STEPS.CHOOSE_NAMING_METHOD)} marginRight={2}>Back</Button>
                    <Button backgroundColor="#7c3aed" textColor="white" onClick={handleBaseNameNext}>Continue to Configuration Table</Button>
                </Box>
            </Box>
        );
    };

    const renderSingleAssetName = () => {
        return (
            <Box>
                <Heading size="large">📝 Asset Name</Heading>
                <FormField label="Enter Asset Name:">
                    <Input
                        value={assetNames[0] || ''}
                        onChange={e => setAssetNames([e.target.value])}
                        placeholder="Enter asset name"
                        maxWidth={MAX_WIDTHS.TEXT_INPUT}
                    />
                    {assetNames[0] && (
                        <Text fontSize="small" textColor="gray" marginTop={1}>
                            Asset ID will be: {generateAssetId(assetNames[0])}
                        </Text>
                    )}
                </FormField>
                {error && <Text textColor="red">{error}</Text>}
                <Box display="flex" marginTop={3}>
                    <Button onClick={() => setStep(STEPS.ENTER_NUM_ASSETS)} marginRight={2}>Back</Button>
                    <Button backgroundColor="#7c3aed" textColor="white" onClick={handleSingleAssetNameNext}>Continue to Configuration Table</Button>
                </Box>
            </Box>
        );
    };

// Helper function to get sensor count for preview (matches bulkOperations logic)
const getSensorCountForComponent = (componentType) => {
    const sensorConfig = {
        'Motor': 7, // 1V, 1H, 2V, 2H, 2A, Tachometer, Current
        'Coupling': 3, // 1V, 2V, Oil Condition + Temperature
        'Breaking Unit': 4, // 1V, 1H, 2V, 2H
        'Pump': 5, // 1V, 1H, 2V, 2H, 2A
        'Gearbox - Single Stage': 4, // 1V, 2V, 2A, Oil Condition + Temperature
        'Gearbox - Two stages': 4, // 1V, 2V, 2A, Oil Condition + Temperature
        'Gearbox - Three stages': 4, // 1V, 2V, 2A, Oil Condition + Temperature
        'Gearbox - Four stages': 4, // 1V, 2V, 2A, Oil Condition + Temperature
    };
    
    return sensorConfig[componentType] || 5; // Default to 5 if not found
};

// Helper function to get sensor details for preview display
const getSensorDetailsForComponent = (componentType) => {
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

// Helper function to generate clean sensor ID suffix
const generateSensorIdSuffix = (sensorName) => {
    return sensorName
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '_')  // Replace non-alphanumeric with underscore
        .replace(/_+/g, '_')         // Replace multiple underscores with single
        .replace(/^_+|_+$/g, '');    // Remove leading/trailing underscores
};

// Back navigation handler for summary screen
const handleSummaryBack = () => {
    // Clear any errors
    setError('');
    
    // Navigate back to the bulk configuration screen to preserve state
    setStep(STEPS.BULK_CONFIGURE_ASSETS);
};


const renderSummary = () => {
    // Calculate totals with dynamic sensor configuration
    const totalAssets = assetsConfig.length;
    const totalUnits = assetsConfig.reduce((sum, asset) => sum + (asset.units || 1), 0);
    // Calculate total components (accounting for units)
    const totalComponents = assetsConfig.reduce((sum, asset) => {
        const units = asset.units || 1;
        return sum + (asset.components.length * units);
    }, 0);

    // Calculate total subcomponents (accounting for units)
    const totalSubcomponents = assetsConfig.reduce((sum, asset) => {
        const units = asset.units || 1;
        return sum + (getTotalSubcomponentCount(asset.components) * units);
    }, 0);

    // Calculate total sensors based on actual component configurations (accounting for units)
    let totalSensors = 0;
    assetsConfig.forEach(asset => {
        const units = asset.units || 1;
        asset.components.forEach(componentType => {
            const subcomponents = getSubcomponentsForComponent(componentType);
            const sensorsPerSubcomponent = getSensorCountForComponent(componentType);
            totalSensors += subcomponents.length * sensorsPerSubcomponent * units;
        });
    });
    
    const avgSensorsPerComponent = totalComponents > 0 ? Math.round(totalSensors / totalComponents * 100) / 100 : 0;

    // Group assets by type for summary
    const assetsByType = assetsConfig.reduce((acc, asset) => {
        const type = asset.type;
        if (!acc[type]) {
            acc[type] = [];
        }
        acc[type].push(asset);
        return acc;
    }, {});

    return (
        <Box>
            <Heading size="large">👀 Review Summary</Heading>
            
            {/* Overview Section */}
            <Box backgroundColor="lightGray1" padding={3} marginBottom={3} borderRadius="8px">
                <Text><strong>🏢 Site:</strong> {getSiteDisplayName(selectedSite)}</Text>
                <Text><strong>📦 Total Assets:</strong> {totalAssets}</Text>
                <Text><strong>🔀 Total Units/Drives:</strong> {totalUnits}</Text>
                <Text><strong>🔧 Total Components:</strong> {totalComponents}</Text>
                <Text><strong>⚙️ Total Subcomponents (Parts):</strong> {totalSubcomponents}</Text>
                <Text><strong>📊 Total Sensors:</strong> {totalSensors} (~{avgSensorsPerComponent} per component)</Text>
                {parseInt(numAssets) > 1 && (
                    <Text><strong>🏷️ Naming Method:</strong> {namingMethod === 'unique' ? 
                        'Unique names' : 'Auto-generated from base name'}</Text>
                )}
            </Box>

            {/* Assets by Type Summary */}
            <Box marginBottom={3}>
                <Text marginBottom={2}><strong>📋 Assets by Type:</strong></Text>
                {Object.entries(assetsByType).map(([type, assets]) => (
                    <Box key={type} marginBottom={2} padding={2} backgroundColor="lightBlue1" borderRadius="6px">
                        <Text fontSize="small">
                            <strong>{type}:</strong> {assets.length} asset{assets.length !== 1 ? 's' : ''}
                        </Text>
                        {assets.slice(0, 3).map(asset => (
                            <Text key={asset.name} fontSize="small" textColor="gray" marginLeft={2}>
                                • {asset.name}
                            </Text>
                        ))}
                        {assets.length > 3 && (
                            <Text fontSize="small" textColor="gray" marginLeft={2}>
                                • ...and {assets.length - 3} more
                            </Text>
                        )}
                    </Box>
                ))}
            </Box>

            {/* Detailed Asset Configuration with Sequential Sensor Numbering per Subcomponent */}
            <Box 
                backgroundColor="white" 
                padding={3} 
                marginBottom={3} 
                borderRadius="8px" 
                border="thick"
                maxHeight="500px"
                overflow="auto"
            >
                <Text marginBottom={2}><strong>📝 Detailed Configuration:</strong></Text>
                
                {assetsConfig.map((asset, assetIndex) => {
                    const units = asset.units || 1;
                    
                    // Sort components by hierarchy order before processing
                    const sortedComponents = [...asset.components].sort((a, b) => {
                        return getComponentHierarchyPosition(a) - getComponentHierarchyPosition(b);
                    });
                    
                    // Create breakdown from sorted components
                    const subcomponentBreakdown = getSubcomponentBreakdown(sortedComponents);
                    
                    // Prepare components for sequential numbering
                    const componentsWithSensors = [];
                    sortedComponents.forEach(comp => {
                        const subcomponents = getSubcomponentsForComponent(comp);
                        const sensors = getSensorDetailsForComponent(comp);
                        
                        subcomponents.forEach(subcompName => {
                            componentsWithSensors.push({
                                componentType: comp,
                                subcomponentName: subcompName,
                                sensors: sensors
                            });
                        });
                    });
                    
                    // Get renumbered sensors
                    const renumberedComponents = renumberSensorsSequentially(componentsWithSensors);
                    
                    const assetSensorCount = renumberedComponents.reduce((sum, comp) => 
                        sum + comp.sensors.length, 0
                    );
                    
                    // Calculate totals considering units and single-instance components
                    const singleInstanceComponents = ['Belt', 'Crushing Unit / Rock Size'];
                    const regularComponents = sortedComponents.filter(c => !singleInstanceComponents.includes(c));
                    const singleInstanceComponentsList = sortedComponents.filter(c => singleInstanceComponents.includes(c));
                    
                    // Calculate sensor counts separately for regular and single-instance components
                    const singleInstanceSensorCount = renumberedComponents
                        .filter(rc => singleInstanceComponents.includes(rc.componentType))
                        .reduce((sum, comp) => sum + comp.sensors.length, 0);
                    const regularSensorCount = assetSensorCount - singleInstanceSensorCount;
                    
                    // Component totals
                    const totalComponentsWithUnits = (regularComponents.length * units) + singleInstanceComponentsList.length;
                    
                    // Subcomponent totals
                    const regularSubcomponentCount = getTotalSubcomponentCount(regularComponents);
                    const singleInstanceSubcomponentCount = getTotalSubcomponentCount(singleInstanceComponentsList);
                    const totalSubcomponentsWithUnits = (regularSubcomponentCount * units) + singleInstanceSubcomponentCount;
                    
                    // Sensor totals
                    const totalSensorsWithUnits = (regularSensorCount * units) + singleInstanceSensorCount;
                    
                    return (
                        <Box 
                            key={assetIndex} 
                            marginBottom={3} 
                            paddingBottom={3} 
                            borderBottom={assetIndex < assetsConfig.length - 1 ? "thick" : "none"}
                        >
                            {/* Asset Header */}
                            <Text fontSize="large"><strong>{asset.name}</strong></Text>
                            <Text fontSize="small" textColor="gray">
                                Type: {asset.type} | Asset ID: {asset.assetId}
                            </Text>
                            
                            {/* ✅ Multi-Unit Display */}
                            {units > 1 && (
                                <Text fontSize="small" textColor="purple" marginTop={1}>
                                    <strong>🔀 Multi-Unit Asset:</strong> {units} drives (components will be duplicated per drive)
                                </Text>
                            )}
                            
                            <Text fontSize="small" textColor="gray" marginBottom={2}>
                                Total: {totalComponentsWithUnits} Components | {totalSubcomponentsWithUnits} Parts | ~{totalSensorsWithUnits} Sensors
                            </Text>
                            
                            {/* ✅ If multi-unit, show breakdown per unit */}
                            {units > 1 ? (
                                <>
                                    {/* Components that appear once per asset (Belt, Crushing Unit / Rock Size) */}
                                    {(() => {
                                        const singleInstanceComponents = ['Belt', 'Crushing Unit / Rock Size'];
                                        const singleInstanceItems = subcomponentBreakdown.filter(item => 
                                            singleInstanceComponents.includes(item.component)
                                        );
                                        
                                        if (singleInstanceItems.length > 0) {
                                            return (
                                                <Box marginLeft={2} marginBottom={3} padding={2} backgroundColor="lightBlue1" borderRadius="4px">
                                                    <Text fontSize="medium" marginBottom={2}>
                                                        <strong>🔗 Single Instance Components</strong>
                                                    </Text>
                                                    <Box marginLeft={2}>
                                                        {singleInstanceItems.map((item, idx) => {
                                                            const subcomponentsWithSensors = renumberedComponents.filter(
                                                                rc => rc.componentType === item.component
                                                            );
                                                            
                                                            const totalSensorsForComponent = subcomponentsWithSensors.reduce(
                                                                (sum, sc) => sum + sc.sensors.length, 0
                                                            );
                                                            
                                                            return (
                                                                <Box key={idx} marginBottom={2}>
                                                                    <Text fontSize="small">
                                                                        <strong>🔧 {item.component}</strong> <Text textColor="gray" fontSize="small">(Unit: empty)</Text>
                                                                    </Text>
                                                                    
                                                                    {/* Show each subcomponent (Part) */}
                                                                    <Box marginLeft={2}>
                                                                        {subcomponentsWithSensors.map((subcomp, scIdx) => {
                                                                            const sensorIdPrefix = `${asset.assetId}_${item.component.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
                                                                            
                                                                            return (
                                                                                <Box key={scIdx} marginBottom={2} padding={2} backgroundColor="white" borderRadius="3px">
                                                                                    <Text fontSize="small">
                                                                                        ↳ <strong>Part: {subcomp.subcomponentName}</strong>
                                                                                    </Text>
                                                                                    
                                                                                    {/* Sensors for this subcomponent */}
                                                                                    <Box marginLeft={2} marginTop={1}>
                                                                                        <Text fontSize="small" textColor="gray">
                                                                                            Sensors ({subcomp.sensors.length}):
                                                                                        </Text>
                                                                                        {subcomp.sensors.map((sensor, sensorIdx) => {
                                                                                            const sensorSuffix = generateSensorIdSuffix(sensor.newName);
                                                                                            const sensorId = `${sensorIdPrefix}_${sensorSuffix}`;
                                                                                            
                                                                                            return (
                                                                                                <Box key={sensorIdx} marginLeft={1}>
                                                                                                    <Text fontSize="small" textColor="gray">
                                                                                                        • <strong>{sensor.newName}</strong> ({sensor.type})
                                                                                                    </Text>
                                                                                                    <Text fontSize="small" textColor="gray" marginLeft={2}>
                                                                                                        ID: {sensorId}
                                                                                                    </Text>
                                                                                                </Box>
                                                                                            );
                                                                                        })}
                                                                                    </Box>
                                                                                </Box>
                                                                            );
                                                                        })}
                                                                        
                                                                        <Text fontSize="small" textColor="purple" marginTop={1}>
                                                                            <strong>Component total:</strong> {item.count} part{item.count !== 1 ? 's' : ''} × {subcomponentsWithSensors[0]?.sensors.length || 0} sensors = {totalSensorsForComponent} sensors
                                                                        </Text>
                                                                    </Box>
                                                                </Box>
                                                            );
                                                        })}
                                                    </Box>
                                                </Box>
                                            );
                                        }
                                        return null;
                                    })()}
                                    
                                    {/* Multi-unit display with Drive breakdown */}
                                    {Array.from({ length: units }, (_, unitIndex) => {
                                    const unitNum = unitIndex + 1;
                                    const unitName = `Drive ${unitNum}`;
                                        
                                        // Filter out single-instance components from per-unit display
                                        const singleInstanceComponents = ['Belt', 'Crushing Unit / Rock Size'];
                                        const perUnitItems = subcomponentBreakdown.filter(item => 
                                            !singleInstanceComponents.includes(item.component)
                                        );
                                    
                                    return (
                                        <Box key={unitIndex} marginLeft={2} marginBottom={3} padding={2} backgroundColor="lightGray1" borderRadius="4px">
                                            <Text fontSize="medium" marginBottom={2}>
                                                <strong>🔀 {unitName}</strong>
                                            </Text>
                                            
                                            {/* Component Breakdown for this unit */}
                                            <Box marginLeft={2}>
                                                    {perUnitItems.map((item, idx) => {
                                                    const subcomponentsWithSensors = renumberedComponents.filter(
                                                        rc => rc.componentType === item.component
                                                    );
                                                    
                                                    const totalSensorsForComponent = subcomponentsWithSensors.reduce(
                                                        (sum, sc) => sum + sc.sensors.length, 0
                                                    );
                                                    
                                                    return (
                                                        <Box key={idx} marginBottom={2}>
                                                            <Text fontSize="small">
                                                                <strong>🔧 {item.component}</strong>
                                                            </Text>
                                                            
                                                            {/* Show each subcomponent (Part) */}
                                                            <Box marginLeft={2}>
                                                                {subcomponentsWithSensors.map((subcomp, scIdx) => {
                                                                    const sensorIdPrefix = `${asset.assetId}_${unitName.replace(' ', '_')}_${item.component.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
                                                                    
                                                                    return (
                                                                        <Box key={scIdx} marginBottom={2} padding={2} backgroundColor="white" borderRadius="3px">
                                                                            <Text fontSize="small">
                                                                                ↳ <strong>Part: {subcomp.subcomponentName}</strong>
                                                                            </Text>
                                                                            
                                                                            {/* Sensors for this subcomponent */}
                                                                            <Box marginLeft={2} marginTop={1}>
                                                                                <Text fontSize="small" textColor="gray">
                                                                                    Sensors ({subcomp.sensors.length}):
                                                                                </Text>
                                                                                {subcomp.sensors.map((sensor, sensorIdx) => {
                                                                                    const sensorSuffix = generateSensorIdSuffix(sensor.newName);
                                                                                    const sensorId = `${sensorIdPrefix}_${sensorSuffix}`;
                                                                                    
                                                                                    return (
                                                                                        <Box key={sensorIdx} marginLeft={1}>
                                                                                            <Text fontSize="small" textColor="gray">
                                                                                                • <strong>{sensor.newName}</strong> ({sensor.type})
                                                                                            </Text>
                                                                                            <Text fontSize="small" textColor="gray" marginLeft={2}>
                                                                                                ID: {sensorId}
                                                                                            </Text>
                                                                                        </Box>
                                                                                    );
                                                                                })}
                                                                            </Box>
                                                                        </Box>
                                                                    );
                                                                })}
                                                                
                                                                <Text fontSize="small" textColor="purple" marginTop={1}>
                                                                    <strong>Component total:</strong> {item.count} part{item.count !== 1 ? 's' : ''} × {subcomponentsWithSensors[0]?.sensors.length || 0} sensors = {totalSensorsForComponent} sensors
                                                                </Text>
                                                            </Box>
                                                        </Box>
                                                    );
                                                })}
                                            </Box>
                                        </Box>
                                    );
                                    })}
                                </>
                            ) : (
                                // Single unit display (original code)
                                <Box marginLeft={2}>
                                    {subcomponentBreakdown.map((item, idx) => {
                                        const subcomponentsWithSensors = renumberedComponents.filter(
                                            rc => rc.componentType === item.component
                                        );
                                        
                                        const totalSensorsForComponent = subcomponentsWithSensors.reduce(
                                            (sum, sc) => sum + sc.sensors.length, 0
                                        );
                                        
                                        return (
                                            <Box key={idx} marginBottom={2}>
                                                <Text fontSize="small">
                                                    <strong>🔧 {item.component}</strong>
                                                </Text>
                                                
                                                <Box marginLeft={2}>
                                                    {subcomponentsWithSensors.map((subcomp, scIdx) => {
                                                        const sensorIdPrefix = `${asset.assetId}_${item.component.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
                                                        
                                                        return (
                                                            <Box key={scIdx} marginBottom={2} padding={2} backgroundColor="lightGray2" borderRadius="3px">
                                                                <Text fontSize="small">
                                                                    ↳ <strong>Part: {subcomp.subcomponentName}</strong>
                                                                </Text>
                                                                
                                                                <Box marginLeft={2} marginTop={1}>
                                                                    <Text fontSize="small" textColor="gray">
                                                                        Sensors ({subcomp.sensors.length}):
                                                                    </Text>
                                                                    {subcomp.sensors.map((sensor, sensorIdx) => {
                                                                        const sensorSuffix = generateSensorIdSuffix(sensor.newName);
                                                                        const sensorId = `${sensorIdPrefix}_${sensorSuffix}`;
                                                                        
                                                                        return (
                                                                            <Box key={sensorIdx} marginLeft={1}>
                                                                                <Text fontSize="small" textColor="gray">
                                                                                    • <strong>{sensor.newName}</strong> ({sensor.type})
                                                                                </Text>
                                                                                <Text fontSize="small" textColor="gray" marginLeft={2}>
                                                                                    ID: {sensorId}
                                                                                </Text>
                                                                            </Box>
                                                                        );
                                                                    })}
                                                                </Box>
                                                            </Box>
                                                        );
                                                    })}
                                                    
                                                    <Text fontSize="small" textColor="purple" marginTop={1}>
                                                        <strong>Component total:</strong> {item.count} part{item.count !== 1 ? 's' : ''} × {subcomponentsWithSensors[0]?.sensors.length || 0} sensors = {totalSensorsForComponent} sensors
                                                    </Text>
                                                </Box>
                                            </Box>
                                        );
                                    })}
                                </Box>
                            )}
                        </Box>
                    );
                })}
            </Box>

            {/* Error Display */}
            {error && <Text textColor="red" marginBottom={2}>{error}</Text>}
            
            {/* Navigation Buttons */}
            <Box display="flex" marginTop={3} marginBottom={4}>
                <Button onClick={handleSummaryBack} marginRight={2}>
                    ← Back to Configuration
                </Button>
                <Button 
                    backgroundColor="#7c3aed" 
                    textColor="white" 
                    onClick={handleCreateAssets}
                    disabled={isLoading}
                >
                    {isLoading ? 'Creating...' : `🚀 Create ${totalAssets} Asset${totalAssets !== 1 ? 's' : ''} (${totalComponents} Components, ${totalSubcomponents} Parts, ${totalSensors} Sensors)`}
                </Button>
            </Box>
        </Box>
    );
};


    // Enhanced success render function
const renderSuccess = () => {
    // Use creationResults instead of assetsConfig
    const results = creationResults || assetsConfig;
    
    const createdAssetCount = results.filter(asset => asset.recordId).length;
    const totalAssetCount = results.length;
    const totalComponentCount = results.reduce((sum, asset) => 
        sum + (asset.createdComponents ? asset.createdComponents.length : 0), 0
    );
    
    // Calculate total subcomponents
    const totalSubcomponentCount = results.reduce((sum, asset) => 
        sum + (asset.createdComponents ? asset.createdComponents.reduce((compSum, comp) => 
            compSum + (comp.createdSubcomponents ? comp.createdSubcomponents.length : 0), 0
        ) : 0), 0
    );
    
    // Calculate total sensors
    const totalSensorCount = results.reduce((sum, asset) => 
        sum + (asset.createdComponents ? asset.createdComponents.reduce((compSum, comp) => 
            compSum + (comp.createdSubcomponents ? comp.createdSubcomponents.reduce((subSum, sub) =>
                subSum + (sub.createdSensors ? sub.createdSensors.length : 0), 0
            ) : 0), 0
        ) : 0), 0
    );
    
    return (
        <Box textAlign="center">
            <Heading size="large">✅ Asset Creation Complete!</Heading>
            
            <Box marginTop={3} marginBottom={3}>
                <Text fontSize="large">
                    <strong>{createdAssetCount}</strong> of <strong>{totalAssetCount}</strong> assets created successfully
                </Text>
                
                {totalComponentCount > 0 && (
                    <Text fontSize="large" marginTop={1}>
                        <strong>{totalComponentCount}</strong> components created
                    </Text>
                )}
                
                {totalSubcomponentCount > 0 && (
                    <Text fontSize="large" marginTop={1}>
                        <strong>{totalSubcomponentCount}</strong> subcomponents (Parts) created
                    </Text>
                )}
                
                {totalSensorCount > 0 && (
                    <Text fontSize="large" marginTop={1}>
                        <strong>{totalSensorCount}</strong> sensors created
                    </Text>
                )}
                
                {createdAssetCount < totalAssetCount && (
                    <Text textColor="orange" marginTop={1}>
                        {totalAssetCount - createdAssetCount} assets failed to create. Check the error message above for details.
                    </Text>
                )}
            </Box>
            
            {/* Show created assets, components, subcomponents, and sensors */}
            <Box backgroundColor="lightGray1" padding={3} marginBottom={3} borderRadius="8px" textAlign="left" maxHeight="400px" overflow="auto">
                <Heading size="small" marginBottom={2}>📋 Created Hierarchy:</Heading>
                
                {results.filter(asset => asset.recordId).map((asset, assetIndex) => (
                    <Box key={assetIndex} marginBottom={3} paddingBottom={2} borderBottom={assetIndex < createdAssetCount - 1 ? "thick" : "none"}>
                        <Text fontSize="large">
                            <strong>Asset {assetIndex + 1}:</strong> {asset.name}
                        </Text>
                        <Text fontSize="small" textColor="gray">
                            Asset ID: {asset.assetId} | Type: {asset.type}
                        </Text>
                        
                        {/* Components */}
                        {asset.createdComponents && asset.createdComponents.length > 0 && (
                            <Box marginLeft={2} marginTop={2}>
                                {asset.createdComponents.map((component, compIndex) => (
                                    <Box key={compIndex} marginBottom={2} backgroundColor="white" padding={2} borderRadius="4px">
                                        <Text>
                                            <strong>Component:</strong> {component.type}
                                        </Text>
                                        
                                        {/* Subcomponents (Parts) */}
                                        {component.createdSubcomponents && component.createdSubcomponents.length > 0 && (
                                            <Box marginLeft={2} marginTop={1}>
                                                {component.createdSubcomponents.map((subcomponent, subIndex) => (
                                                    <Box key={subIndex} marginBottom={1} backgroundColor="lightGray2" padding={1} borderRadius="3px">
                                                        <Text fontSize="small">
                                                            <strong>↳ Part:</strong> {subcomponent.name}
                                                        </Text>
                                                        
                                                        {/* Sensors */}
                                                        {subcomponent.createdSensors && subcomponent.createdSensors.length > 0 && (
                                                            <Box marginLeft={2} marginTop={1}>
                                                                <Text fontSize="small" textColor="gray">
                                                                    Sensors ({subcomponent.createdSensors.length}):
                                                                </Text>
                                                                {subcomponent.createdSensors.map((sensor, sensorIdx) => (
                                                                    <Text key={sensorIdx} fontSize="small" textColor="gray" marginLeft={1}>
                                                                        • {sensor.sensorName} ({sensor.sensorType})
                                                                    </Text>
                                                                ))}
                                                            </Box>
                                                        )}
                                                        
                                                        {(!subcomponent.createdSensors || subcomponent.createdSensors.length === 0) && (
                                                            <Text fontSize="small" textColor="orange" marginLeft={2}>
                                                                ⚠️ No sensors created for this subcomponent
                                                            </Text>
                                                        )}
                                                    </Box>
                                                ))}
                                            </Box>
                                        )}
                                        
                                        {(!component.createdSubcomponents || component.createdSubcomponents.length === 0) && (
                                            <Text fontSize="small" textColor="orange" marginLeft={2}>
                                                ⚠️ No subcomponents created for this component
                                            </Text>
                                        )}
                                    </Box>
                                ))}
                            </Box>
                        )}
                        
                        {(!asset.createdComponents || asset.createdComponents.length === 0) && (
                            <Text fontSize="small" textColor="orange" marginLeft={2}>
                                ⚠️ No components created for this asset
                            </Text>
                        )}
                    </Box>
                ))}
            </Box>
            
            <Box backgroundColor="lightBlue1" padding={2} marginBottom={3} borderRadius="6px">
                <Text fontSize="small">
                    <strong>🎉 Success!</strong> Your assets with their complete hierarchy are now in Airtable:
                    Assets → Components → Parts (Subcomponents) → Sensors
                </Text>
            </Box>
            
            <Button 
                backgroundColor="#7c3aed"
                textColor="white"
                onClick={() => {
                    resetForm();
                    setStep(STEPS.SELECT_SITE);
                }}
                marginTop={3}
            >
                🚀 Create More Assets
            </Button>
        </Box>
    );
};

    // Main render logic
    const renderCurrentStep = () => {
        switch (step) {
            case STEPS.SELECT_SITE: 
                return (
                    <Box height="100%">
                        <SiteSelector
                            siteRecords={siteRecords}
                            selectedSite={selectedSite}
                            setSelectedSite={setSelectedSite}
                            showSiteDropdown={showSiteDropdown}
                            setShowSiteDropdown={setShowSiteDropdown}
                            onNext={handleSiteSelect}
                            error={error}
                        />
                    </Box>
                );
            case STEPS.CHOOSE_IMPORT_METHOD: 
                return renderImportMethod();
            case STEPS.UPLOAD_EXCEL: 
                return (
                    <FileUploader
                        selectedSite={selectedSite}
                        isLoading={isLoading}
                        setIsLoading={setIsLoading}
                        error={error}
                        setError={setError}
                        parseError={parseError}
                        setParseError={setParseError}
                        setParsedData={setParsedData}
                        setUploadedFile={setUploadedFile}
                        onSuccess={() => setStep(STEPS.REVIEW_EXCEL_DATA)}
                        onBack={() => setStep(STEPS.CHOOSE_IMPORT_METHOD)}
                        onUseManualEntry={() => setStep(STEPS.ENTER_NUM_ASSETS)}
                    />
                );
            case STEPS.REVIEW_EXCEL_DATA: 
                return renderExcelDataReview();
            case STEPS.ENTER_NUM_ASSETS: 
                return renderNumAssets();
            case STEPS.CHOOSE_NAMING_METHOD: 
                return renderNamingMethod();
            case STEPS.ENTER_ASSET_NAMES: 
                return renderAssetNames();
            case STEPS.ENTER_BASE_NAME: 
                return renderBaseName();
            case STEPS.ENTER_ASSET_NAME: 
                return renderSingleAssetName();
            case STEPS.BULK_CONFIGURE_ASSETS: 
                return (
                    <BulkAssetConfigurator
                        selectedSite={selectedSite}
                        assetNames={assetNames}
                        namingMethod={namingMethod}
                        existingConfig={assetsConfig} // Pass existing configuration
                        onComplete={handleBulkConfigurationComplete}
                        onBack={() => {
                            if (parseInt(numAssets) === 1) {
                                // For single asset, go back to number of assets step
                                setStep(STEPS.ENTER_NUM_ASSETS);
                            } else if (namingMethod === 'unique') {
                                setStep(STEPS.CHOOSE_NAMING_METHOD);
                            } else {
                                setStep(STEPS.ENTER_BASE_NAME);
                            }
                        }}
                        error={error}
                    />
                );
            case STEPS.REVIEW_SUMMARY: 
                return renderSummary();
            case STEPS.SUCCESS: 
                return renderSuccess();
            default: 
                return (
                    <Box height="100%">
                        <SiteSelector
                            siteRecords={siteRecords}
                            selectedSite={selectedSite}
                            setSelectedSite={setSelectedSite}
                            showSiteDropdown={showSiteDropdown}
                            setShowSiteDropdown={setShowSiteDropdown}
                            onNext={handleSiteSelect}
                            error={error}
                        />
                    </Box>
                );
        }
    };

    if (!sitesTable) {
        return (
            <Box padding={3}>
                <Text textColor="red">⚠️ Sites table not found. Please create a table named 'Sites'.</Text>
            </Box>
        );
    }

    return (
        <Box padding={3} width="100%" height="100vh" display="flex" flexDirection="column">
            {renderCurrentStep()}
        </Box>
    );
}

initializeBlock(() => <AssetCreatorExtension />);