interface consumeMessage {
    content: Buffer;  //Conteudo da mensagem
    fields: {
        deliveryTag: number; //id unico da mensagem
        redelivered: boolean; //foi reenviaada ?
        exchange: string;
        routingKey: string;
    };
    properties: {
        contentType: string;
        contentEncoding: string;
        headers: object;
        deliveryMode: number;
        priority: number;
        correlationId: string;          //1 = nao persistente, 2 = persistente
        replyTo: string;
        expiration: string;
        messageId: string;
        timestamp: number;
        type: string;
        userId: string;
        appId: string;
        clusterId: string;
    }
}