import { OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { MessagesWsService } from './messages-ws.service.js';
import { Server, Socket } from 'socket.io'
import { NewMessageDto } from './dto/new-message.dto.js';
import { JwtService } from '@nestjs/jwt';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface.js';

@WebSocketGateway({ cors: true })
export class MessagesWsGateway implements OnGatewayConnection, OnGatewayDisconnect {

  @WebSocketServer() wss: Server;

  constructor(
    private readonly messagesWsService: MessagesWsService,

    private readonly jwtService: JwtService

  ) {}

  async handleConnection(client: Socket ) {

    const token = client.handshake.headers.authentication as string;

    let payload: JwtPayload;

    try {
      payload = this.jwtService.verify(token);
      await this.messagesWsService.registerClient(client, payload.id);
    } catch (error) {
      client.disconnect();
      return;
    }

    // se emite mediante el websocketserver la cantidad de clientes conectados
    this.wss.emit('clients-updated', this.messagesWsService.getConnectedClients());
    
  }

  handleDisconnect(client: Socket ) {
    this.messagesWsService.removeClient(client.id);

    this.wss.emit('clients-updated', this.messagesWsService.getConnectedClients());
  }


  // Escuchar el evento generado desde el cliente
  // message-from-client
  // # Ver porque no me deja tipar al payload, no imprime el console.log NewMessageDto
  @SubscribeMessage('message-from-client')
  onMessageFromClient( client: Socket, payload: any ) {

    // message-from-server

    // ! Emite únicamente al cliente.
    // client.emit('message-from-server', {
    //   fullName: "Soy yo",
    //   message: payload.message || 'no-message!!'
    // })


    // ! Emitir a todos MENOS, al cliente inicial
    // client.broadcast.emit('message-from-server', {
    //   fullName: "Soy yo",
    //   message: payload.message || 'no-message!!'
    // })

    this.wss.emit('message-from-server', {
      fullName: this.messagesWsService.getUserFullNameBySocketId(client.id),
      message: payload.message || 'no-message!!'
    })

  }

}
