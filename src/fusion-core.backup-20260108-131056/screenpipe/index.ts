/**
 * Screenpipe OCR Timeline Integration
 *
 * Complete system for capturing, parsing, and searching screen OCR history
 * Integrates with operationTorque's correlation engine
 */

export { ScreenpipeParser, ParsedOCRContent, OCRFrame } from './ScreenpipeParser.js';
export {
  TimelineBuilder,
  TimelineEvent,
  TimelineEventType,
  TimelineQuery,
  TimelineStats
} from './TimelineBuilder.js';
export {
  ContextDetector,
  ContextDetectionResult,
  DetectionSignal
} from './ContextDetector.js';
export {
  EntityExtractor,
  EntityExtractionResult,
  Person,
  Decision,
  Blocker,
  Commitment,
  Project
} from './EntityExtractor.js';
export {
  CompressedStorage,
  StorageConfig,
  StorageIndex,
  StorageStats
} from './CompressedStorage.js';
