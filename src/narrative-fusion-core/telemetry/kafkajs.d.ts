/**
 * Minimal type declarations for kafkajs
 * The real kafkajs package is only needed at runtime when Kafka is enabled.
 */
declare module 'kafkajs' {
    export interface KafkaConfig {
        clientId?: string;
        brokers: string[];
    }

    export interface ProducerConfig {
        allowAutoTopicCreation?: boolean;
        transactionalId?: string;
    }

    export interface RecordMetadata {
        topicName: string;
        partition: number;
        errorCode: number;
        offset?: string;
        timestamp?: string;
    }

    export interface ProducerRecord {
        topic: string;
        messages: Array<{ key?: string; value: string; headers?: Record<string, string> }>;
    }

    export interface Producer {
        connect(): Promise<void>;
        disconnect(): Promise<void>;
        send(record: ProducerRecord): Promise<RecordMetadata[]>;
        sendBatch(batch: { topicMessages: ProducerRecord[] }): Promise<RecordMetadata[]>;
    }

    export class Kafka {
        constructor(config: KafkaConfig);
        producer(config?: ProducerConfig): Producer;
    }
}
