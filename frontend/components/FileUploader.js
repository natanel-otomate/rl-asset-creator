import React, { useState } from 'react';
import { Box, Button, FormField, Text, Heading } from '@airtable/blocks/ui';
import { parseFile } from '../utils/fileParser.js';
import { getSiteDisplayName } from '../utils/validation.js';

export const FileUploader = ({ 
    selectedSite,
    isLoading,
    setIsLoading,
    error,
    setError,
    parseError,
    setParseError,
    setParsedData,
    setUploadedFile,
    onSuccess,
    onBack,
    onUseManualEntry
}) => {
    const [headerSelectionData, setHeaderSelectionData] = useState(null);
    const [selectedMachineHeader, setSelectedMachineHeader] = useState('');
    const [selectedQtyHeader, setSelectedQtyHeader] = useState('');
    const [currentFile, setCurrentFile] = useState(null);

    const handleFileUpload = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        setCurrentFile(file);
        setIsLoading(true);
        setError('');
        setParseError('');
        setHeaderSelectionData(null);

        try {
            const result = await parseFile(file);
            
            if (result.requiresHeaderSelection) {
                // Show header selection UI
                setHeaderSelectionData(result);
                setIsLoading(false);
            } else {
                // Parsing successful
                setParsedData(result.assets);
                setUploadedFile(file);
                setIsLoading(false);
                onSuccess();
            }
        } catch (err) {
            setParseError(err.message);
            setIsLoading(false);
        }
    };

    const handleHeaderSelection = async () => {
        if (!selectedMachineHeader || !selectedQtyHeader) {
            setError('Please select both Machine and Quantity headers');
            return;
        }

        if (selectedMachineHeader === selectedQtyHeader) {
            setError('Machine and Quantity headers must be different');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            const machineIndex = parseInt(selectedMachineHeader);
            const qtyIndex = parseInt(selectedQtyHeader);
            
            const result = await parseFile(currentFile, machineIndex, qtyIndex);
            
            if (result.assets) {
                setParsedData(result.assets);
                setUploadedFile(currentFile);
                setHeaderSelectionData(null);
                onSuccess();
            } else {
                throw new Error('Failed to parse file with selected headers');
            }
        } catch (err) {
            setParseError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const resetHeaderSelection = () => {
        setHeaderSelectionData(null);
        setSelectedMachineHeader('');
        setSelectedQtyHeader('');
        setCurrentFile(null);
    };

    // Header Selection UI
    if (headerSelectionData) {
        return (
            <Box>
                <Heading size="large">📋 Select Headers</Heading>
                <Text>Site: <strong>{getSiteDisplayName(selectedSite)}</strong></Text>
                <Text>File: <strong>{currentFile?.name}</strong></Text>
                
                <Box marginTop={3} marginBottom={3}>
                    <Text textColor="orange"><strong>⚠️ Header Selection Required</strong></Text>
                    <Text fontSize="small" marginTop={1}>
                        {headerSelectionData.error}
                    </Text>
                </Box>

                <Box backgroundColor="lightGray1" padding={3} marginTop={3} borderRadius="6px">
                    <Text><strong>Available Headers (Row 2):</strong></Text>
                    <Box marginTop={2}>
                        {headerSelectionData.headers.map((header, index) => (
                            <Text key={index} fontSize="small" marginBottom={1}>
                                <strong>Column {index + 1}:</strong> "{header.name || '(empty)'}"
                            </Text>
                        ))}
                    </Box>
                </Box>

                <Box display="flex" gap={4} marginTop={3}>
                    <FormField label="Machine/Equipment Column:" width="250px">
                        <select 
                            value={selectedMachineHeader}
                            onChange={e => setSelectedMachineHeader(e.target.value)}
                            style={{ 
                                width: '100%',
                                padding: '8px', 
                                border: '1px solid #ccc',
                                borderRadius: '4px',
                                fontSize: '14px'
                            }}
                        >
                            <option value="">Select Machine Column...</option>
                            {headerSelectionData.headers.map((header, index) => (
                                <option key={index} value={index}>
                                    Column {index + 1}: {header.name || '(empty)'}
                                </option>
                            ))}
                        </select>
                    </FormField>

                    <FormField label="Quantity Column:" width="250px">
                        <select 
                            value={selectedQtyHeader}
                            onChange={e => setSelectedQtyHeader(e.target.value)}
                            style={{ 
                                width: '100%',
                                padding: '8px', 
                                border: '1px solid #ccc',
                                borderRadius: '4px',
                                fontSize: '14px'
                            }}
                        >
                            <option value="">Select Quantity Column...</option>
                            {headerSelectionData.headers.map((header, index) => (
                                <option key={index} value={index}>
                                    Column {index + 1}: {header.name || '(empty)'}
                                </option>
                            ))}
                        </select>
                    </FormField>
                </Box>

                {selectedMachineHeader && selectedQtyHeader && (
                    <Box backgroundColor="lightBlue1" padding={2} marginTop={3} borderRadius="4px">
                        <Text fontSize="small">
                            <strong>Selection Preview:</strong><br/>
                            Machine: Column {parseInt(selectedMachineHeader) + 1} - "{headerSelectionData.headers[parseInt(selectedMachineHeader)]?.name}"<br/>
                            Quantity: Column {parseInt(selectedQtyHeader) + 1} - "{headerSelectionData.headers[parseInt(selectedQtyHeader)]?.name}"
                        </Text>
                    </Box>
                )}

                {isLoading && (
                    <Box display="flex" alignItems="center" marginTop={2}>
                        <Text>⏳ Parsing file with selected headers...</Text>
                    </Box>
                )}

                {error && <Text textColor="red" marginTop={2}>{error}</Text>}
                {parseError && (
                    <Box marginTop={2}>
                        <Text textColor="red"><strong>Parse Error:</strong></Text>
                        <Box backgroundColor="lightGray1" padding={2} marginTop={1} maxHeight="200px" overflow="auto">
                            <Text fontSize="small" style={{ whiteSpace: 'pre-wrap' }}>{parseError}</Text>
                        </Box>
                    </Box>
                )}

                <Box display="flex" marginTop={3}>
                    <Button onClick={resetHeaderSelection} marginRight={2} disabled={isLoading}>
                        Choose Different File
                    </Button>
                    <Button 
                        variant="primary" 
                        onClick={handleHeaderSelection}
                        disabled={!selectedMachineHeader || !selectedQtyHeader || isLoading}
                        backgroundColor="#7c3aed"
                        textColor="white"
                    >
                        Parse with Selected Headers
                    </Button>
                </Box>
            </Box>
        );
    }

    // Main File Upload UI
    return (
        <Box>
            <Heading size="large">📤 Upload File</Heading>
            <Text>Site: <strong>{getSiteDisplayName(selectedSite)}</strong></Text>
            
            <Box marginTop={3} marginBottom={3}>
                <Text><strong>Supported Formats:</strong></Text>
                <Box backgroundColor="lightGray1" padding={3} marginTop={2} borderRadius="6px">
                    <Text fontSize="small"><strong>CSV Files (.csv)</strong></Text>
                    <Text fontSize="small" marginTop={1}>
                        The system will automatically look for "Machine" and "Quantity" headers in row 2.
                        If not found, you'll be able to select the correct columns manually.
                    </Text>
                    
                    <Text fontSize="small" marginTop={2}><strong>Excel Files (.xlsx, .xls)</strong></Text>
                    <Text fontSize="small" marginTop={1}>
                        Same header detection as CSV files. Works with any sheet.
                    </Text>
                    
                    <Text fontSize="small" marginTop={2}><strong>Expected Format:</strong></Text>
                    <Text fontSize="small">Row 1: Any content (usually title or empty)</Text>
                    <Text fontSize="small">Row 2: Headers (Machine, Qty, etc.)</Text>
                    <Text fontSize="small">Row 3+: Data rows</Text>
                    
                    <Text fontSize="small" marginTop={2}><strong>Example:</strong></Text>
                    <Text fontSize="small">Row 2: Equipment Name | Quantity | Location</Text>
                    <Text fontSize="small">Row 3: "Ball mill 01; Ball mill 02" | "2" | "Plant A"</Text>
                </Box>
            </Box>
            
            <FormField label="Select file:">
                <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileUpload}
                    style={{
                        padding: '8px',
                        border: '1px solid #ccc',
                        borderRadius: '4px',
                        maxWidth: '400px'
                    }}
                />
            </FormField>
            
            {isLoading && (
                <Box display="flex" alignItems="center" marginTop={2}>
                    <Text>⏳ Reading and analyzing file...</Text>
                </Box>
            )}
            
            {parseError && (
                <Box marginTop={2}>
                    <Text textColor="red"><strong>Parse Error:</strong></Text>
                    <Box backgroundColor="lightGray1" padding={2} marginTop={1} maxHeight="200px" overflow="auto">
                        <Text fontSize="small" style={{ whiteSpace: 'pre-wrap' }}>{parseError}</Text>
                    </Box>
                </Box>
            )}
            {error && <Text textColor="red" marginTop={2}>{error}</Text>}
            
            <Box display="flex" marginTop={3}>
                <Button onClick={onBack} marginRight={2}>Back</Button>
                <Button variant="primary" onClick={onUseManualEntry}>Use Manual Entry Instead</Button>
            </Box>
        </Box>
    );
};