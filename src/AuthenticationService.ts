import {
    AuthTokensResponse,
    exchangeCodeForAccessToken, exchangeNpssoForCode,
    exchangeRefreshTokenForAuthTokens
} from "psn-api";

export class AuthenticationService { 
    npsso:string;
    authorization:AuthTokensResponse; 

    constructor(npsso:string) { 
        this.npsso = npsso;
     }  
     
    async ColdStart(sso:string){
        const accessCode = await exchangeNpssoForCode(sso);
        this.authorization = await exchangeCodeForAccessToken(accessCode);
        return this.authorization;
    }

    async GetNewToken(){     
        if(!this.authorization){
            return await this.ColdStart(this.npsso);
        }

        const now = new Date();
        const expirationDate = new Date(
            now.getTime() + this.authorization.expiresIn * 1000
        ).toISOString();

        const isAccessTokenExpired = new Date(expirationDate).getTime() < now.getTime();

        if (isAccessTokenExpired) {
            console.log("Token expired. Getting a new one...!");
            this.authorization = await exchangeRefreshTokenForAuthTokens(this.authorization.refreshToken);
        }

        return this.authorization;
    }
 }