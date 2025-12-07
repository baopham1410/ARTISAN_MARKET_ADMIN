import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Typography, Button, Input, Form, Space, message, Spin, Popconfirm } from 'antd';
import { ShoppingOutlined, NumberOutlined, TagOutlined, DeploymentUnitOutlined, PictureOutlined, AppstoreOutlined, FileAddOutlined, ArrowLeftOutlined, EditOutlined, DeleteOutlined, StarOutlined } from '@ant-design/icons';
import { collection, onSnapshot, query, Firestore, DocumentData, deleteDoc, doc, QuerySnapshot, DocumentSnapshot, addDoc, Timestamp, updateDoc } from 'firebase/firestore'; 

// Import Context để lấy db
import { useFirebase } from '../context/FirebaseContext'; 

const { Title, Text } = Typography;
const { TextArea } = Input;

// --- 1. ĐỊNH NGHĨA TYPES ---

interface Product {
    id: string;
    name: string; // Tên Sản Phẩm
    category: string;
    price: number;
    quantity: number; // Số Lượng Tồn
    description: string;
    imageUrl: string;
    rating: number;
}

interface ProductFormValues {
    name: string;
    category: string;
    price: number;
    quantity: number;
    description: string;
    imageURL: string;
}


// --- 2. COMPONENT FORM THÊM/CHỈNH SỬA SẢN PHẨM ---

interface ProductFormProps {
    onCancel: () => void;
    onSave: (values: ProductFormValues) => Promise<void>; 
    isSaving: boolean;
    initialValues?: ProductFormValues; 
    isEditMode?: boolean; 
}

/**
 * Form nhập liệu chung cho sản phẩm mới và chỉnh sửa (ĐÃ CẬP NHẬT GIAO DIỆN).
 */
const ProductBaseForm: React.FC<ProductFormProps> = ({ onCancel, onSave, isSaving, initialValues, isEditMode = false }) => {
    const [form] = Form.useForm<ProductFormValues>();
    
    // Set giá trị ban đầu khi component load 
    React.useEffect(() => {
        if (initialValues) {
            form.setFieldsValue(initialValues);
        } else {
            form.resetFields();
        }
    }, [initialValues, form]);

    // Xử lý lưu sản phẩm
    const handleSave = async () => {
        try {
            const values = await form.validateFields();
            const finalValues = {
                ...values,
                price: Number(values.price),
                quantity: Number(values.quantity),
            };
            await onSave(finalValues); 
        } catch (errorInfo) {
            console.error('Validation Failed:', errorInfo);
            message.error('Vui lòng kiểm tra lại các trường nhập liệu.');
        }
    };

    const titleText = isEditMode ? 'Chỉnh Sửa Sản Phẩm' : 'Thêm Sản Phẩm Mới';
    const buttonText = isEditMode ? 'Cập Nhật Sản Phẩm' : 'Lưu Sản Phẩm';

    return (
        <Card
            title={
                <Space>
                    <Button 
                        icon={<ArrowLeftOutlined />} 
                        onClick={onCancel} 
                        type="text" 
                        style={{ color: '#333' }}
                    />
                    <Title level={4} style={{ margin: 0, color: '#333' }}>{titleText}</Title>
                </Space>
            }
            style={{ 
                borderRadius: 12, 
                marginTop: 20, 
                boxShadow: '0 8px 20px rgba(0,0,0,0.08)' // Thêm box shadow
            }}
        >
            <Text type="secondary" style={{ display: 'block', marginBottom: 24, borderBottom: '1px solid #f0f0f0', paddingBottom: 16 }}>
                {isEditMode ? 'Chỉnh sửa thông tin chi tiết của sản phẩm.' : 'Nhập thông tin chi tiết cho sản phẩm thủ công mới.'}
            </Text>

            <Form
                form={form}
                layout="vertical"
                initialValues={initialValues || { category: 'ceramics' }}
                onFinish={handleSave}
            >
                <Row gutter={40}> {/* Tăng gutter để có khoảng cách giữa 2 cột */}
                    
                    {/* CỘT TRÁI: Tên Sản Phẩm & Danh Mục & Ảnh */}
                    <Col xs={24} md={12}>
                        <Form.Item
                            name="name"
                            label={<Text strong>Tên Sản Phẩm</Text>}
                            rules={[{ required: true, message: 'Vui lòng nhập tên sản phẩm!' }]}
                        >
                            <Input placeholder="VD: Bình Gốm Lục Bình Hoa" prefix={<ShoppingOutlined />} size="large" />
                        </Form.Item>
                        
                        <Form.Item
                            name="category"
                            label={<Text strong>Danh Mục</Text>}
                            rules={[{ required: true, message: 'Vui lòng nhập danh mục!' }]}
                        >
                            <Input placeholder="VD: ceramics" prefix={<DeploymentUnitOutlined />} size="large" /> 
                        </Form.Item>
                        
                        <Form.Item
                            name="imageURL"
                            label={<Text strong>Ảnh Sản Phẩm (URL)</Text>}
                            rules={[{ required: true, message: 'Vui lòng nhập URL ảnh sản phẩm!' }]}
                        >
                            <Input 
                                placeholder="Dán đường dẫn ảnh sản phẩm vào đây" 
                                prefix={<PictureOutlined />} 
                                size="large"
                            />
                        </Form.Item>
                        <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 20 }}>
                            (Sử dụng URL ảnh để hiển thị trong danh sách)
                        </Text>
                    </Col>
                    
                    {/* CỘT PHẢI: Giá, Số Lượng & Mô Tả */}
                    <Col xs={24} md={12}>
                        <Row gutter={24}>
                            <Col span={12}>
                                <Form.Item
                                    name="price"
                                    label={<Text strong>Giá (đ)</Text>}
                                    rules={[
                                        { required: true, message: 'Vui lòng nhập giá!' },
                                        { type: 'number', min: 0, transform: (value) => Number(value), message: 'Giá phải là số dương!' }
                                    ]}
                                >
                                    <Input 
                                        type="number" 
                                        placeholder="350000" 
                                        min={0} 
                                        prefix={<TagOutlined />}
                                        size="large"
                                    />
                                </Form.Item>
                            </Col>
                            <Col span={12}>
                                <Form.Item
                                    name="quantity"
                                    label={<Text strong>Số Lượng Tồn</Text>}
                                    rules={[
                                        { required: true, message: 'Vui lòng nhập số lượng!' },
                                        { type: 'number', min: 0, transform: (value) => Number(value), message: 'Số lượng phải là số dương hoặc 0!' }
                                    ]}
                                >
                                    <Input 
                                        type="number" 
                                        placeholder="50" 
                                        min={0} 
                                        prefix={<NumberOutlined />} 
                                        size="large"
                                    />
                                </Form.Item>
                            </Col>
                        </Row>

                        <Form.Item
                            name="description"
                            label={<Text strong>Mô Tả Sản Phẩm</Text>}
                            rules={[{ required: true, message: 'Vui lòng nhập mô tả!' }]}
                        >
                            <TextArea rows={5} placeholder="Sản phẩm thủ công mỹ nghệ tinh xảo, chất lượng cao..." />
                        </Form.Item>
                    </Col>
                </Row>
                
                {/* Nút Hành động */}
                <Row justify="end" style={{ marginTop: 40 }}>
                    <Space size="large">
                        <Button onClick={onCancel} size="large">
                            Hủy
                        </Button>
                        <Button 
                            type="primary" 
                            htmlType="submit" 
                            loading={isSaving}
                            size="large"
                            // Màu cam chủ đạo cho nút chính
                            style={{ 
                                backgroundColor: isEditMode ? '#1890ff' : '#FF6F00', 
                                borderColor: isEditMode ? '#1890ff' : '#FF6F00', 
                                borderRadius: 8 
                            }}
                        >
                            {buttonText}
                        </Button>
                    </Space>
                </Row>
            </Form>
        </Card>
    );
};


// --- 3. COMPONENT QUẢN LÝ SẢN PHẨM CHÍNH ---

const customStyles = {
    // Cập nhật styles cho Header
    tableHeader: {
        padding: '12px 0',
        borderBottom: '2px solid #ddd', // Đường kẻ đậm hơn
        marginBottom: 16,
        color: '#333',
        fontWeight: 'bold' as const, 
        backgroundColor: '#fafafa', // Thêm màu nền nhạt
        display: 'flex' as const,
        alignItems: 'middle',
    },
    tableRow: {
        padding: '16px 0', // Tăng padding
        borderBottom: '1px solid #f0f0f0', // Đường kẻ rõ hơn
        alignItems: 'top', // Canh lề trên cho hình ảnh
        display: 'flex' as const,
    },
    emptyTable: {
        textAlign: 'center' as const,
        padding: 50,
        color: '#999',
    },
};

const ProductManagement: React.FC = () => {
    const { db, isAuthReady } = useFirebase();
    const [viewMode, setViewMode] = useState<'list' | 'add' | 'edit'>('list'); 
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null); 

    // --- LOGIC FIRESTORE (Giữ nguyên) ---

    // 1. Tải Danh Sách Sản Phẩm (onSnapshot)
    useEffect(() => {
        if (!isAuthReady || !db) {
            if (!isAuthReady) setLoading(true); 
            return;
        }

        setLoading(true);
        const productsCollectionRef = collection(db as Firestore, `products`);
        const q = query(productsCollectionRef);

        const unsubscribe = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
            const productsData: Product[] = [];
            snapshot.forEach((doc: DocumentSnapshot<DocumentData>) => {
                const data = doc.data() as DocumentData;
                
                productsData.push({
                    id: doc.id,
                    name: data.name || 'Sản phẩm không tên',
                    category: data.category || 'N/A',
                    price: data.price || 0,
                    quantity: data.quantity || 0,
                    description: data.description || '',
                    imageUrl: data.imageUrl || '',
                    rating: data.rating || 0,
                });
            });
            setProducts(productsData);
            setLoading(false);
        }, (error: unknown) => { 
            console.error("Lỗi khi tải dữ liệu sản phẩm:", error);
            setLoading(false);
            message.error('Không thể tải dữ liệu sản phẩm. Vui lòng kiểm tra console.');
        });

        return () => unsubscribe();
    }, [db, isAuthReady]);

    // 2. Lưu Sản Phẩm Mới (addDoc)
    const handleAddProduct = async (values: ProductFormValues) => {
        if (!db) {
            message.error("Kết nối database chưa sẵn sàng.");
            return;
        }

        setIsSaving(true);
        try {
            const productsCollectionRef = collection(db, `products`);
            await addDoc(productsCollectionRef, {
                name: values.name,
                category: values.category,
                price: Number(values.price),
                quantity: Number(values.quantity),
                description: values.description,
                imageUrl: values.imageURL,
                rating: 0,
                createdAt: Timestamp.now(), 
            });

            message.success(`Đã thêm sản phẩm "${values.name}" thành công!`);
            setViewMode('list');
        } catch (error) {
            console.error("Lỗi khi thêm sản phẩm:", error);
            message.error('Lỗi khi lưu sản phẩm.');
        } finally {
            setIsSaving(false);
        }
    };

    // 3. Cập Nhật Sản Phẩm (updateDoc)
    const handleUpdateProduct = async (values: ProductFormValues) => {
        if (!db || !editingProduct) {
            message.error("Sản phẩm không hợp lệ hoặc kết nối database chưa sẵn sàng.");
            return;
        }

        setIsSaving(true);
        try {
            const productDocRef = doc(db, `products`, editingProduct.id);
            await updateDoc(productDocRef, {
                name: values.name,
                category: values.category,
                price: Number(values.price),
                quantity: Number(values.quantity),
                description: values.description,
                imageUrl: values.imageURL,
            });

            message.success(`Đã cập nhật sản phẩm "${values.name}" thành công!`);
            setEditingProduct(null);
            setViewMode('list');
        } catch (error) {
            console.error("Lỗi khi cập nhật sản phẩm:", error);
            message.error('Lỗi khi cập nhật sản phẩm.');
        } finally {
            setIsSaving(false);
        }
    };
    
    // 4. Xóa Sản Phẩm (deleteDoc)
    const handleDeleteProduct = async (productId: string, productName: string) => {
        if (!db) {
            message.error("Kết nối database chưa sẵn sàng.");
            return;
        }

        try {
            const productDocRef = doc(db, `products`, productId);
            await deleteDoc(productDocRef);
            message.success(`Đã xóa sản phẩm "${productName}" thành công!`);
        } catch (error) {
            console.error("Lỗi khi xóa sản phẩm:", error);
            message.error('Lỗi khi xóa sản phẩm.');
        }
    };

    // Hàm mở form chỉnh sửa
    const openEditForm = (product: Product) => {
        setEditingProduct(product);
        setViewMode('edit');
    };
    
    // Hàm hủy form
    const handleCancelForm = () => {
        setEditingProduct(null);
        setViewMode('list');
    };
    
    // --- RENDERING ---

    // Hàm render danh sách sản phẩm (ĐÃ CẬP NHẬT GIAO DIỆN)
    const renderProductList = () => {
        if (loading) {
            return (
                <div style={customStyles.emptyTable}>
                    <Spin size="large" tip="Đang tải danh sách sản phẩm..." />
                </div>
            );
        }
        
        if (products.length === 0) {
            return (
                <div style={customStyles.emptyTable}>
                    <AppstoreOutlined style={{ fontSize: 48, color: '#e0e0e0', marginBottom: 16 }} />
                    <Text type="secondary">
                        Chưa có sản phẩm nào
                        <br />
                        Nhấn "**Thêm Sản Phẩm**" để bắt đầu
                    </Text>
                </div>
            );
        }
        
        // Bố cục mới: Ảnh (2) | Tên & ID (4) | Danh Mục (4) | Giá (4) | Số Lượng (4) | Hành Động & Đánh Giá (6)
        return (
            <div>
                {products.map(product => (
                    <Row key={product.id} style={customStyles.tableRow} gutter={16} align="middle">
                        
                        {/* Cột 1: Ảnh (2) */}
                        <Col span={2}>
                            <img 
                                src={product.imageUrl || 'https://via.placeholder.com/50'} 
                                alt={product.name} 
                                style={{ width: 50, height: 50, objectFit: 'cover', borderRadius: 6, border: '1px solid #eee' }}
                            />
                        </Col>
                        
                        {/* Cột 2: Tên & ID (4) */}
                        <Col span={4}>
                            <Text strong style={{ color: '#000' }}>{product.name}</Text>
                            <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>ID: {product.id.substring(0, 8)}</Text>
                        </Col>
                        
                        {/* Cột 3: Danh Mục (4) */}
                        <Col span={4}>
                            <Text>{product.category}</Text>
                        </Col>
                        
                        {/* Cột 4: Giá (4) */}
                        <Col span={4}>
                            <Text strong style={{ color: '#FF6F00' }}>{product.price.toLocaleString('vi-VN')} đ</Text>
                        </Col>
                        
                        {/* Cột 5: Số Lượng Tồn (4) */}
                        <Col span={4}>
                            <Text style={{ fontWeight: 500 }}>{product.quantity}</Text>
                        </Col>
                        
                        {/* Cột 6: Hành Động & Đánh Giá (6) */}
                        <Col span={6}>
                            <Space size="middle">
                                <Button 
                                    icon={<EditOutlined />} 
                                    size="small" 
                                    title="Chỉnh sửa"
                                    onClick={() => openEditForm(product)} 
                                />
                                <Popconfirm
                                    title="Xác nhận xóa"
                                    description={`Bạn có chắc muốn xóa sản phẩm "${product.name}"?`}
                                    onConfirm={() => handleDeleteProduct(product.id, product.name)}
                                    okText="Xóa"
                                    cancelText="Hủy"
                                >
                                    <Button 
                                        icon={<DeleteOutlined />} 
                                        size="small" 
                                        danger 
                                        title="Xóa sản phẩm"
                                    />
                                </Popconfirm>
                            </Space>
                            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4, color: '#777' }}>
                                <StarOutlined style={{ marginRight: 4, color: '#FFC107' }} />
                                **{product.rating.toFixed(1)}** sao
                            </Text>
                        </Col>
                    </Row>
                ))}
            </div>
        );
    }
    
    // --- MAIN RENDER LOGIC ---

    if (viewMode === 'add') {
        return (
            <ProductBaseForm 
                onCancel={handleCancelForm} 
                onSave={handleAddProduct}
                isSaving={isSaving}
                isEditMode={false}
            />
        );
    }

    if (viewMode === 'edit' && editingProduct) {
        // Chuẩn bị giá trị ban đầu cho form chỉnh sửa
        const initialFormValues: ProductFormValues = {
            name: editingProduct.name,
            category: editingProduct.category,
            price: editingProduct.price,
            quantity: editingProduct.quantity,
            description: editingProduct.description,
            imageURL: editingProduct.imageUrl,
        };
        
        return (
            <ProductBaseForm 
                onCancel={handleCancelForm} 
                onSave={handleUpdateProduct} 
                isSaving={isSaving}
                initialValues={initialFormValues} 
                isEditMode={true}
            />
        );
    }

    return (
        <Card
            title={<Title level={4} style={{ margin: 0, color: '#333' }}>Quản Lý Sản Phẩm</Title>}
            extra={
                <Button 
                    type="primary" 
                    icon={<FileAddOutlined />} 
                    onClick={() => setViewMode('add')} 
                    // Màu cam chủ đạo
                    style={{ backgroundColor: '#FF6F00', borderColor: '#FF6F00', borderRadius: 8, fontWeight: 'bold' }}
                >
                    Thêm Sản Phẩm
                </Button>
            }
            style={{ 
                borderRadius: 12, 
                boxShadow: '0 8px 20px rgba(0,0,0,0.08)' // Thêm box shadow
            }}
        >
            <Text type="secondary" style={{ marginBottom: 16, display: 'block', borderBottom: '1px solid #f0f0f0', paddingBottom: 16 }}>
                Quản lý và cập nhật thông tin sản phẩm thủ công.
            </Text>
            
            {/* Header của bảng: Đã cập nhật span (2, 4, 4, 4, 4, 6) */}
            <Row style={customStyles.tableHeader} gutter={16} align="middle">
                <Col span={2}><Text strong>Ảnh</Text></Col>
                <Col span={4}><Text strong>Tên Sản Phẩm</Text></Col>
                <Col span={4}><Text strong>Danh Mục</Text></Col>
                <Col span={4}><Text strong>Giá</Text></Col>
                <Col span={4}><Text strong>Số Lượng Tồn</Text></Col>
                <Col span={6}><Text strong>Hành Động & Đánh Giá</Text></Col>
            </Row>

            <div style={{ maxHeight: 'calc(100vh - 300px)', overflowY: 'auto' }}>
                {renderProductList()}
            </div>

        </Card>
    );
};

export default ProductManagement;