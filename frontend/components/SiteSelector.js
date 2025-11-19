import React from 'react';
import { Box, Button, FormField, Text, Heading, expandRecordPickerAsync } from '@airtable/blocks/ui';
import { MAX_WIDTHS } from '../utils/constants.js';
import { getSiteDisplayName } from '../utils/validation.js';

export const SiteSelector = ({ 
    siteRecords, 
    selectedSite, 
    setSelectedSite, 
    showSiteDropdown, 
    setShowSiteDropdown,
    onNext,
    error 
}) => {
    const handleSiteSelection = async () => {
        if (!siteRecords || siteRecords.length === 0) {
            return;
        }

        try {
            const selectedRecord = await expandRecordPickerAsync(siteRecords);
            if (selectedRecord) {
                setSelectedSite(selectedRecord);
                setShowSiteDropdown(false);
            }
        } catch (err) {
            // User cancelled the picker
            console.log('Site selection cancelled');
        }
    };

    return (
        <Box height="100%" display="flex" flexDirection="column" paddingX="32px" paddingY="32px">
            <Heading size="large" marginBottom={3}>🚀 Asset Creator Extension</Heading>
            
            <FormField label="🏢 Select Site">
                <Box>
                    <Button
                        onClick={handleSiteSelection}
                        variant={selectedSite ? "primary" : "default"}
                        backgroundColor={selectedSite ? "#7c3aed" : undefined}
                        textAlign="left"
                        width="400px"
                    >
                        {selectedSite 
                            ? getSiteDisplayName(selectedSite)
                            : "Choose a site..."
                        }
                    </Button>
                </Box>
            </FormField>
            
            {error && <Text textColor="red" marginTop={2}>{error}</Text>}
            
            {selectedSite && (
                <Button backgroundColor="#7c3aed" textColor="white" onClick={onNext} marginTop={3} width="80px">
                    Next
                </Button>
            )}
        </Box>
    );
};