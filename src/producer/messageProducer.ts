import { createQueue } from "../config/rabbitmq"

export async function sendMessage(queueName: string, message: string){
    
    const channel = await createQueue(queueName); 
    channel.sendToQueue(queueName, Buffer.from(message));

    console.log(" [x] You sent: %s", message);
} 