// Updated Summary Component with quantity support
// Add this to components/Summary.js or update the summary section in index.js

import React from 'react';
import { Box, Button, Text, Heading } from '@airtable/blocks/ui';
import { 
    formatComponentSummary, 
    getTotalComponentCount, 
    componentsToQuantityFormat 
} from '../utils/componentQuantity.js';

export const Summary = ({ 
    selectedSite, 
    assetsConfig, 
    numAssets, 
    namingMethod, 
    onBack, 
    onCreateAssets, 
    getSiteDisplayName,
    getSensorCountForComponent 
}) => {
    // Calculate totals with dynamic sensor configuration including quantities
    const totalAssets = assetsConfig.length;
    
    // Calculate total components considering quantities
    const totalComponents = assetsConfig.reduce((sum, asset) => {
        // Check if asset has the new quantity format or old format
        if (asset.componentQuantities) {
            return sum + getTotalComponentCount(asset.componentQuantities);
        } else if (asset.components) {
            // Convert old format to quantity format for calculation
            const quantityFormat = componentsToQuantityFormat(asset.components);
            return sum + getTotalComponentCount(quantityFormat);
        }
        return sum;
    }, 0);
    
    // Calculate total component types (unique component types regardless of quantity)
    const totalComponentTypes = assetsConfig.reduce((sum, asset) => {
        if (asset.componentQuantities) {
            return sum + asset.componentQuantities.length;
        } else if (asset.components) {
            const quantityFormat = componentsToQuantityFormat(asset.components);
            return sum + quantityFormat.length;
        }
        return sum;
    }, 0);
    
    // Calculate total sensors based on actual component configurations including quantities
    let totalSensors = 0;
    assetsConfig.forEach(asset => {
        if (asset.componentQuantities) {
            // Use the quantity format if available
            asset.componentQuantities.forEach(({ component, quantity }) => {
                const sensorCountPerComponent = getSensorCountForComponent(component);
                totalSensors += sensorCountPerComponent * quantity;
            });
        } else if (asset.components) {
            // Fallback to old format (which already includes expanded components)
            asset.components.forEach(componentName => {
                const sensorCount = getSensorCountForComponent(componentName);
                totalSensors += sensorCount;
            });
        }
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
        <Box height="100%" display="flex" flexDirection="column" paddingX="32px" paddingY="32px">
            <Box marginBottom={4}>
                <Heading size="large">👀 Review Summary</Heading>
                <Text textColor="gray" marginTop={1}>
                    Review your asset configuration before creating the records. Component quantities are shown below.
                </Text>
            </Box>
            
            {/* Overview Section */}
            <Box backgroundColor="lightGray1" padding={3} marginBottom={3} borderRadius="8px">
                <Text><strong>🏢 Site:</strong> {getSiteDisplayName(selectedSite)}</Text>
                <Text><strong>📦 Total Assets:</strong> {totalAssets}</Text>
                <Text><strong>🔧 Total Components:</strong> {totalComponents} ({totalComponentTypes} types)</Text>
                <Text><strong>📊 Total Sensors:</strong> {totalSensors} (~{avgSensorsPerComponent} per component)</Text>
                {parseInt(numAssets) > 1 && (
                    <Text><strong>🏷️ Naming Method:</strong> {namingMethod === 'unique' ? 
                        'Unique names' : 'Auto-generated from base name'}</Text>
                )}
            </Box>

            {/* Assets by Type Summary */}
            <Box marginBottom={4}>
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

            {/* Detailed Asset List with Component Quantities */}
            <Box 
                flex="1" 
                overflowY="auto" 
                marginBottom={4}
                border="1px solid #e5e7eb"
                borderRadius="8px"
                backgroundColor="white"
            >
                <Box 
                    padding={2} 
                    backgroundColor="lightGray1" 
                    borderBottom="1px solid #e5e7eb"
                    position="sticky"
                    top="0"
                    zIndex="1"
                >
                    <Text><strong>📝 Detailed Asset Configuration</strong></Text>
                </Box>
                
                {assetsConfig.map((asset, index) => {
                    // Determine component display format
                    let componentDisplay = '';
                    let componentCount = 0;
                    
                    if (asset.componentQuantities) {
                        componentDisplay = formatComponentSummary(asset.componentQuantities);
                        componentCount = getTotalComponentCount(asset.componentQuantities);
                    } else if (asset.components) {
                        const quantityFormat = componentsToQuantityFormat(asset.components);
                        componentDisplay = formatComponentSummary(quantityFormat);
                        componentCount = getTotalComponentCount(quantityFormat);
                    }
                    
                    return (
                        <Box key={index} padding={3} borderBottom="1px solid #f0f0f0">
                            <Box display="flex" justifyContent="space-between" alignItems="start" marginBottom={1}>
                                <Text fontSize="large" fontWeight="600">
                                    {asset.name}
                                </Text>
                                <Text fontSize="small" textColor="gray">
                                    {asset.type} • {componentCount} components
                                </Text>
                            </Box>
                            
                            <Text fontSize="small" textColor="gray" marginBottom={1}>
                                <strong>Asset ID:</strong> {asset.assetId || 'Auto-generated'}
                            </Text>
                            
                            <Text fontSize="small" textColor="gray">
                                <strong>Components:</strong> {componentDisplay || 'No components configured'}
                            </Text>
                            
                            {/* Show sensor count for this asset */}
                            {asset.componentQuantities && (
                                <Text fontSize="small" textColor="gray">
                                    <strong>Sensors:</strong> {
                                        asset.componentQuantities.reduce((count, { component, quantity }) => {
                                            return count + (getSensorCountForComponent(component) * quantity);
                                        }, 0)
                                    } total
                                </Text>
                            )}
                        </Box>
                    );
                })}
            </Box>

            {/* Component Breakdown */}
            <Box marginBottom={4} padding={3} backgroundColor="lightGreen1" borderRadius="8px">
                <Text marginBottom={2}><strong>🔧 Component Breakdown:</strong></Text>
                {(() => {
                    const componentTotals = new Map();
                    
                    assetsConfig.forEach(asset => {
                        if (asset.componentQuantities) {
                            asset.componentQuantities.forEach(({ component, quantity }) => {
                                componentTotals.set(component, (componentTotals.get(component) || 0) + quantity);
                            });
                        } else if (asset.components) {
                            const quantityFormat = componentsToQuantityFormat(asset.components);
                            quantityFormat.forEach(({ component, quantity }) => {
                                componentTotals.set(component, (componentTotals.get(component) || 0) + quantity);
                            });
                        }
                    });
                    
                    return Array.from(componentTotals.entries())
                        .sort(([,a], [,b]) => b - a)
                        .map(([component, count]) => (
                            <Text key={component} fontSize="small" textColor="gray">
                                • <strong>{component}:</strong> {count} unit{count !== 1 ? 's' : ''} 
                                ({count * getSensorCountForComponent(component)} sensors)
                            </Text>
                        ));
                })()}
            </Box>

            {/* Action Buttons */}
            <Box display="flex" justifyContent="space-between">
                <Button onClick={onBack}>
                    ← Back to Configuration
                </Button>
                
                <Button 
                    backgroundColor="#22c55e" 
                    textColor="white" 
                    onClick={onCreateAssets}
                    size="large"
                >
                    🚀 Create {totalAssets} Assets ({totalComponents} Components, {totalSensors} Sensors)
                </Button>
            </Box>
        </Box>
    );
};