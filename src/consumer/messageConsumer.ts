import { createQueue } from "../config/rabbitmq";

export async function consumeMessage(queueName: string, callback: (msg: string) => Promise<void>) : Promise<void> {
    
    queueName = 'System'; 
    
    const channel = await createQueue(queueName);
    
    channel.prefetch(1);//configurar prefetch

    console.log(queueName);

    await channel.consume(queueName, async (message) => {
        if (message) {
            
            const id = message.fields.deliveryTag; 
            const isRetry = message.fields.redelivered; //confirma se foi reenviada
            try 
            {
                const content = message.content.toString();
                const data = JSON.parse(content);

                console.log(" [x] Rabbit MQ received: %s", data);
                // chama o callback que foi passado
                await callback(data); //primeiro processa

                channel.ack(message); //depois confirma so se der certo
                console.log(`Message [${id}] processed`);
            } 
            catch{
                console.error(` [✗] Error processing message [${id}]:`, Error);
                
                // 🆕 Decidir o que fazer com o erro
                if (isRetry) {
                    // Segunda tentativa falhou, descartar
                    console.log(`Discarding message [${id}] after retry`);
                    channel.nack(message, false, false);
                } else {
                    // Primeira tentativa falhou, tentar novamente
                    console.log(`Requeuing message [${id}] for retry`);
                    channel.nack(message, false, true);
                }
            }
        }
    });
}