import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { v4 as uuidv4 } from "uuid";

const dynamoClient = new DynamoDBClient({ region: "us-east-1" });
const s3Client = new S3Client({ region: "us-east-1" });
const S3_BUCKET = "vfpagos-files";

export const handler = async (event) => {
  try {
    const { Casa, fileBase64, fileName } = event.body ? JSON.parse(event.body) : event;

    if (!Casa || !fileBase64 || !fileName) {
      return { statusCode: 400, body: JSON.stringify({ message: "Faltan datos" }) };
    }

    const fileBuffer = Buffer.from(fileBase64, "base64");

    // Subir a S3
    const s3Key = `${uuidv4()}-${fileName}`;
    await s3Client.send(new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: s3Key,
      Body: fileBuffer,
    }));

    const s3Url = `https://${S3_BUCKET}.s3.amazonaws.com/${s3Key}`;

    // Guardar en DynamoDB
    await dynamoClient.send(new PutItemCommand({
      TableName: "vfPagos",
      Item: {
        IdPago: { S: uuidv4() },
        Casa: { S: Casa },
        FileURL: { S: s3Url },
        CreatedAt: { S: new Date().toISOString() },
      },
    }));

    return { statusCode: 200, body: JSON.stringify({ message: "Registro guardado", s3Url }) };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: JSON.stringify({ message: "Error interno", error: err.message }) };
  }
};
