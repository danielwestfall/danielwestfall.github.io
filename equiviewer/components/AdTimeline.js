import React from 'react';
import { Typography, Button, Grid, Box, Dialog, DialogTitle, DialogContent, DialogActions, TextField } from "@mui/material";
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import AdTimelineCard from './AdTimelineCard';

const AdTimeline = ({ 
    currentVideoAds, 
    hasUnsavedChanges, 
    onPlayVideoWithAds, 
    onVote, 
    formatTime, 
    onPlayAd, 
    onUpdateAd,
    onDeleteAd,
    voices,
    estimateDuration,
    onRequestImprovement,
    onFlagAd,
}) => {
    const [flaggingAd, setFlaggingAd] = React.useState(null); // AD being flagged
    const [flagReason, setFlagReason] = React.useState("");

    const handleOpenFlag = (ad) => {
        setFlaggingAd(ad);
        setFlagReason("");
    };

    const handleConfirmFlag = () => {
        if (flaggingAd) onFlagAd(flaggingAd, flagReason);
        setFlaggingAd(null);
        setFlagReason("");
    };
    return (
        <>
            <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap', gap: 1, mt: 1, mb: 2 }}>
                 <Typography variant="h5" sx={{ flexGrow: 1, minWidth: 0, color: "text.primary", fontWeight: 700 }}>
                     Saved Descriptions ({currentVideoAds.length}) {hasUnsavedChanges && <span style={{ color: 'var(--md-sys-color-primary)', fontSize: '0.6em', verticalAlign: 'middle' }}>(Unsaved Edits)</span>}
                </Typography>
                <Button 
                    variant="contained" 
                    color="secondary" 
                    startIcon={<PlayArrowIcon />}
                    onClick={onPlayVideoWithAds}
                    size="small"
                >
                    Play with ADs
                </Button>
            </Box>
            
            {currentVideoAds.length === 0 ? (
                <Typography sx={{ color: "text.secondary", fontStyle: "italic", mt: 2 }}>No descriptions added for this video yet.</Typography>
            ) : (
                <Grid container spacing={2}>
                    {currentVideoAds.map((ad, index) => {
                        const nextAd = currentVideoAds[index + 1];
                        return (
                            <AdTimelineCard
                                key={ad.id}
                                ad={ad}
                                nextAd={nextAd}
                                formatTime={formatTime}
                                updateDuration={estimateDuration} // Passed explicitly because child relies on it
                                estimateDuration={estimateDuration}
                                onVote={onVote}
                                onUpdateAd={onUpdateAd}
                                onDeleteAd={onDeleteAd}
                                onRequestImprovement={onRequestImprovement}
                                onOpenFlag={onFlagAd ? handleOpenFlag : null}
                                voices={voices}
                            />
                        );
                    })}
                </Grid>
            )}

        {/* Flag confirmation dialog */}
        <Dialog open={!!flaggingAd} onClose={() => setFlaggingAd(null)} maxWidth="xs" fullWidth>
            <DialogTitle>Flag Description</DialogTitle>
            <DialogContent>
                <Typography variant="body2" sx={{ mb: 2 }}>
                    Flag this description as containing offensive or inappropriate content. It will be hidden from public view until an admin reviews it.
                </Typography>
                <TextField
                    label="Reason (optional)"
                    placeholder="e.g. offensive language, harassment..."
                    multiline
                    rows={2}
                    fullWidth
                    size="small"
                    value={flagReason}
                    onChange={(e) => setFlagReason(e.target.value)}
                    inputProps={{ maxLength: 500 }}
                />
            </DialogContent>
            <DialogActions>
                <Button onClick={() => setFlaggingAd(null)}>Cancel</Button>
                <Button onClick={handleConfirmFlag} color="error" variant="contained">Submit Flag</Button>
            </DialogActions>
        </Dialog>
        </>
    );
};

export default React.memo(AdTimeline);
